import getProductData from 'get-product-name'
import u64 from 'u64'

export class Wishlist {
  static async new(username, id) {
    const instance = new this({ username, id })
    await instance.fetch()
    return instance
  }

  constructor(opts) {
    this.username = opts.username
    this.id = opts.id
  }

  async fetch() {
    try {
      this.doc = await _CC.usersDb.get(_CC.wishlistManager.getDocId(this.id))
    } catch {
      throw new Error(_CC.lang('WISHLIST_FETCH_FAIL'))
    }
    if (this.doc.ownerUserId !== this.username) {
      throw new Error(_CC.lang('WISHLIST_FETCH_FAIL'))
    }
    this.items = this.doc.items
  }

  async save() {
    this.doc.updatedAt = new Date().toISOString()
    try {
      const { rev } = await _CC.usersDb.put(this.doc)
      this.doc._rev = rev
    } catch {
      await this.fetch()
      throw new Error(_CC.lang('WISHLIST_CONFLICT'))
    }
  }

  async get(id) {
    const item = this.items.find((item) => item.id === id)
    if (!item) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))
    return item
  }

  async itemsVisibleToUser(username) {
    const addedBySelfAtTop = async (items) => {
      return [
        ...items.filter((item) => item.addedBy === this.username),
        ...items.filter((item) => item.addedBy !== this.username),
      ]
    }

    if (this.username === username) {
      return this.items.filter((item) => item.addedBy === username)
    }

    return await addedBySelfAtTop(this.items)
  }

  async add({ itemUrlOrName, suggest, note, addedBy }) {
    this.assertWritable()
    if (!itemUrlOrName) {
      throw new Error(_CC.lang('WISHLIST_URL_REQUIRED'))
    }

    const item = {}

    const nonFatalErrors = []

    const potentialUrl = itemUrlOrName.split(' ').pop()
    const url = parseURL(potentialUrl)
    let productData
    try {
      if (url) productData = await getProductData(url, _CC.config.proxyServer)
    } catch (err) {
      nonFatalErrors.push(err.toString())
    }

    item.id = u64.encode(new Date().getTime().toString())
    item.name = productData ? productData.name : ''
    item.price = productData?.price
    item.image = productData?.image
    item.addedBy = addedBy
    item.pledgedBy = addedBy === this.username || suggest ? undefined : addedBy
    item.note = note

    if (url) item.url = url
    if (!url) item.name = itemUrlOrName

    this.items.push(item)
    await this.save()

    return { nonFatalErrors }
  }

  async remove(id) {
    this.assertWritable()
    const index = this.items.findIndex((item) => item.id === id)
    if (index === -1) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))
    this.items.splice(index, 1)
    await this.save()
  }

  async pledge(id, user) {
    this.assertWritable()
    const item = await this.get(id)
    item.pledgedBy = user

    if (_CC.config.autoArchivePledges) {
      item.archived = true
    }
    await this.save()
  }

  async unpledge(id) {
    this.assertWritable()
    const item = await this.get(id)
    item.pledgedBy = undefined
    await this.save()
  }

  async move(id, places) {
    this.assertWritable()
    if (places === 0) throw new Error('places should never be 0')

    const index = this.items.findIndex((item) => item.id === id)
    if (index === -1) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))

    while (
      this.items[index + places] &&
      this.items[index + places].addedBy !== this.username
    ) {
      if (places < 0) {
        places--
      } else {
        places++
      }
    }
    if (
      index < 0 ||
      index >= this.items.length ||
      index + places < 0 ||
      index + places >= this.items.length
    ) {
      throw new Error(_CC.lang('WISHLIST_MOVE_INVALID'))
    }

    const item = this.items.splice(index, 1)[0]
    this.items.splice(index + places, 0, item)
    await this.save()
  }

  async moveTop(id) {
    this.assertWritable()
    const index = this.items.findIndex((item) => item.id === id)
    if (index === -1) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))

    const item = this.items.splice(index, 1)[0]
    this.items.unshift(item)
    await this.save()
  }

  async moveBottom(id) {
    this.assertWritable()
    const index = this.items.findIndex((item) => item.id === id)
    if (index === -1) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))

    const item = this.items.splice(index, 1)[0]
    this.items.push(item)
    await this.save()
  }

  canMoveItemToDoc(item, destinationDoc, actor = {}) {
    if (!actor?._id || actor._id === '_CCUNKNOWN') return false
    if (actor.pledgeOnly) return false
    if (this.doc.archivedAt || destinationDoc?.archivedAt) return false
    if (destinationDoc?.ownerUserId !== this.doc.ownerUserId) return false
    if (destinationDoc.id === this.doc.id) return false

    const hiddenSuggestion =
      item.addedBy !== this.doc.ownerUserId && item.pledgedBy === undefined
    const canGloballyEdit = actor.admin && _CC.config.adminCanEditAllWishlists

    if (
      (actor._id === this.doc.ownerUserId || canGloballyEdit) &&
      !hiddenSuggestion
    ) {
      return true
    }

    return (
      hiddenSuggestion &&
      item.addedBy === actor._id &&
      _CC.wishlistManager.canSuggestDoc(this.doc, actor) &&
      _CC.wishlistManager.canSuggestDoc(destinationDoc, actor)
    )
  }

  async moveItemToWishlist(itemId, destinationWishlistId, actor) {
    this.assertWritable()

    if (!destinationWishlistId || destinationWishlistId === this.id) {
      throw new Error(_CC.lang('WISHLIST_MOVE_DESTINATION_INVALID'))
    }

    let destinationDoc
    try {
      destinationDoc = await _CC.usersDb.get(
        _CC.wishlistManager.getDocId(destinationWishlistId),
      )
    } catch {
      throw new Error(_CC.lang('WISHLIST_MOVE_DESTINATION_INVALID'))
    }

    if (
      destinationDoc.type !== 'wishlist' ||
      destinationDoc.ownerUserId !== this.doc.ownerUserId ||
      destinationDoc.archivedAt
    ) {
      throw new Error(_CC.lang('WISHLIST_MOVE_DESTINATION_INVALID'))
    }

    const itemIndex = this.items.findIndex((item) => item.id === itemId)
    if (itemIndex === -1) throw new Error(_CC.lang('WISHLIST_ITEM_MISSING'))

    const item = structuredClone(this.items[itemIndex])
    if (!this.canMoveItemToDoc(item, destinationDoc, actor)) {
      throw new Error(_CC.lang('WISHLIST_MOVE_TO_LIST_GUARD'))
    }

    if (
      destinationDoc.items.some(
        (destinationItem) => destinationItem.id === item.id,
      )
    ) {
      throw new Error(_CC.lang('WISHLIST_MOVE_COLLISION'))
    }

    destinationDoc.items.push(item)
    destinationDoc.updatedAt = new Date().toISOString()

    try {
      const { rev } = await _CC.usersDb.put(destinationDoc)
      destinationDoc._rev = rev
    } catch {
      throw new Error(_CC.lang('WISHLIST_CONFLICT'))
    }

    this.items.splice(itemIndex, 1)
    this.doc.updatedAt = new Date().toISOString()

    try {
      await this.save()
    } catch {
      try {
        await rollbackDestinationMove(destinationDoc._id, item.id)
      } catch {
        // Best effort rollback; preserving the source item is safer than hiding
        // the conflict behind a second persistence error.
      }
      await _CC.wishlistManager.clearCache()
      throw new Error(_CC.lang('WISHLIST_CONFLICT'))
    }

    await _CC.wishlistManager.clearCache()
    return destinationDoc
  }

  async setItemData(id, data) {
    this.assertWritable()
    const item = await this.get(id)

    for (const key of ['name', 'note', 'url', 'price', 'image']) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) {
        throw new Error(_CC.lang('NOTE_MISSING_PROP', key))
      }
      item[key] = data[key]
    }

    await this.save()
  }

  async refreshItemData(id) {
    this.assertWritable()
    const item = await this.get(id)

    if (!item.url) {
      throw new Error(_CC.lang('WISHLIST_REFRESH_NO_URL'))
    }

    const productData = await getProductData(item.url)
    if (!productData) return // short-circuit when there's no data

    for (const key of ['name', 'price', 'image']) {
      if (productData[key]) item[key] = productData[key]
    }

    await this.save()
  }

  async archive(id) {
    this.assertWritable()
    const item = await this.get(id)
    item.archived = true
    await this.save()
  }

  async restore(id) {
    this.assertWritable()
    const item = await this.get(id)
    item.archived = false
    await this.save()
  }

  async rename(name) {
    this.doc.name = _CC.wishlistManager.validateName(name)
    await this.save()
  }

  async setSettings({ name, description, visibility, allowedUsers }) {
    this.doc.name = _CC.wishlistManager.validateName(name)
    this.doc.description = description ?? ''
    this.doc.visibility = visibility === 'private' ? 'private' : 'public'
    this.doc.allowedUsers = await this.normalizeAllowedUsers(allowedUsers)
    await this.save()
  }

  async normalizeAllowedUsers(allowedUsers) {
    const usernames = `${allowedUsers ?? ''}`
      .split(',')
      .map((user) => user.trim())
      .filter(Boolean)
      .filter((user) => user !== this.username)

    const uniqueUsernames = [...new Set(usernames)]
    if (uniqueUsernames.length === 0) return []

    const rows = (
      await _CC.usersDb.allDocs({ include_docs: true, keys: uniqueUsernames })
    ).rows
    const validUsers = new Set(
      rows
        .filter((row) => row.doc)
        .map((row) => row.doc)
        .filter(
          (doc) => doc.type !== 'wishlist' && !doc._id?.startsWith('_design/'),
        )
        .map((doc) => doc._id),
    )

    return uniqueUsernames.filter((user) => validUsers.has(user))
  }

  async archiveWishlist() {
    if (this.doc.isDefault) {
      throw new Error(_CC.lang('WISHLIST_DEFAULT_DELETE_GUARD'))
    }
    this.doc.archivedAt = new Date().toISOString()
    await this.save()
  }

  async restoreWishlist() {
    this.doc.archivedAt = null
    await this.save()
  }

  async deleteWishlist() {
    if (this.doc.isDefault) {
      throw new Error(_CC.lang('WISHLIST_DEFAULT_DELETE_GUARD'))
    }
    await _CC.usersDb.remove(this.doc)
    const user = await _CC.usersDb.get(this.username)
    user.wishlistIds = (user.wishlistIds ?? []).filter((id) => id !== this.id)
    await _CC.usersDb.put(user)
    await _CC.wishlistManager.clearCache()
  }

  assertWritable() {
    if (this.doc.archivedAt) {
      throw new Error(_CC.lang('WISHLIST_ARCHIVED_READ_ONLY'))
    }
  }
}

function parseURL(string) {
  try {
    const url = new URL(string)
    if (url) return url
  } catch {
    // Not a valid URL
  }
}

async function rollbackDestinationMove(destinationDocId, itemId) {
  const destinationDoc = await _CC.usersDb.get(destinationDocId)
  const itemIndex = destinationDoc.items.findIndex((item) => item.id === itemId)
  if (itemIndex === -1) return
  destinationDoc.items.splice(itemIndex, 1)
  destinationDoc.updatedAt = new Date().toISOString()
  await _CC.usersDb.put(destinationDoc)
}
