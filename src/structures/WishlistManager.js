import { Wishlist } from './Wishlist.js'
import { customAlphabet } from 'nanoid'

const nanoid = customAlphabet(
  'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLFGQZbfghjklqvwyzrict',
)

export class WishlistManager {
  constructor() {
    this.wishlistsCache = new Map()
  }

  async get(username, wishlistId) {
    wishlistId ??= await this.getDefaultWishlistId(username)
    const cacheKey = `${username}:${wishlistId}`
    const cached = this.wishlistsCache.get(cacheKey)
    if (cached) return cached

    const wishlist = await Wishlist.new(username, wishlistId)
    this.wishlistsCache.set(cacheKey, wishlist)
    return wishlist
  }

  getDocId(wishlistId) {
    return `wishlist:${wishlistId}`
  }

  async getDefaultWishlistId(username) {
    const user = await _CC.usersDb.get(username)
    if (user.defaultWishlistId) return user.defaultWishlistId

    const wishlists = await this.listForOwner(username, {
      includeArchived: true,
      viewer: { _id: username },
    })
    const defaultWishlist = wishlists.find((wishlist) => wishlist.isDefault)
    if (!defaultWishlist) throw new Error(_CC.lang('WISHLIST_FETCH_FAIL'))

    user.defaultWishlistId = defaultWishlist.id
    await _CC.usersDb.put(user)
    return defaultWishlist.id
  }

  async listForOwner(username, { viewer, includeArchived = false } = {}) {
    const rows = (
      await _CC.usersDb.allDocs({
        include_docs: true,
        startkey: 'wishlist:',
        endkey: 'wishlist:\ufff0',
      })
    ).rows

    const wishlists = rows
      .map((row) => row.doc)
      .filter((doc) => doc.type === 'wishlist')
      .filter((doc) => doc.ownerUserId === username)
      .filter((doc) => includeArchived || !doc.archivedAt)
      .filter((doc) => this.canViewDoc(doc, viewer))

    return this.sort(wishlists)
  }

  async listVisible(viewer) {
    const rows = (
      await _CC.usersDb.allDocs({
        include_docs: true,
        startkey: 'wishlist:',
        endkey: 'wishlist:\ufff0',
      })
    ).rows

    return this.sort(
      rows
        .map((row) => row.doc)
        .filter((doc) => doc.type === 'wishlist')
        .filter((doc) => !doc.archivedAt || this.canEditDoc(doc, viewer))
        .filter((doc) => this.canViewDoc(doc, viewer)),
    )
  }

  sort(wishlists) {
    return wishlists.sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }

  canViewDoc(wishlist, viewer = {}) {
    if (!wishlist) return false
    if (this.canEditDoc(wishlist, viewer)) return true
    if (wishlist.archivedAt) return false
    if (wishlist.visibility === 'public') return true
    return wishlist.allowedUsers?.includes(viewer?._id)
  }

  canEditDoc(wishlist, viewer = {}) {
    if (!wishlist) return false
    return viewer?._id === wishlist.ownerUserId || viewer?.admin
  }

  canSuggestDoc(wishlist, viewer = {}) {
    if (!this.canViewDoc(wishlist, viewer)) return false
    if (wishlist.archivedAt) return false
    if (!_CC.config.suggestionsEnabled) return false
    if (!_CC.config.pledgeSuggest && viewer?.pledgeOnly) return false
    return true
  }

  async create({ ownerUserId, name, description = '', visibility = 'public' }) {
    const trimmedName = this.validateName(name)
    const user = await _CC.usersDb.get(ownerUserId)
    const existing = await this.listForOwner(ownerUserId, {
      includeArchived: true,
      viewer: { _id: ownerUserId },
    })
    const now = new Date().toISOString()
    const id = nanoid()
    const isDefault = existing.length === 0
    const doc = {
      _id: this.getDocId(id),
      type: 'wishlist',
      id,
      ownerUserId,
      name: trimmedName,
      description,
      visibility: visibility === 'private' ? 'private' : 'public',
      allowedUsers: [],
      items: [],
      isDefault,
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    }

    await _CC.usersDb.put(doc)
    user.wishlistIds = [...new Set([...(user.wishlistIds ?? []), id])]
    if (isDefault || !user.defaultWishlistId) user.defaultWishlistId = id
    await _CC.usersDb.put(user)
    return await this.get(ownerUserId, id)
  }

  validateName(name) {
    const trimmedName = `${name ?? ''}`.trim()
    if (!trimmedName) throw new Error(_CC.lang('WISHLIST_NAME_REQUIRED'))
    if (trimmedName.length > 256) {
      throw new Error(_CC.lang('WISHLIST_NAME_TOO_LONG'))
    }
    return trimmedName
  }

  async clearCache() {
    this.wishlistsCache = new Map()
  }
}
