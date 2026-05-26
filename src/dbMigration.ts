export async function doDbMigrations() {
  await pfpStringToObject()
  await usersToWishlistDocs()
}

async function pfpStringToObject() {
  for (const { doc: user } of (
    await _CC.usersDb.allDocs({ include_docs: true })
  ).rows) {
    if (!isUserDoc(user)) continue
    if (typeof user.pfp === 'string') {
      user.pfp = { url: user.pfp }
      await _CC.usersDb.put(user)
      console.log(`Migrated user ${user._id} pfp string to object`)
    }
  }
}

async function usersToWishlistDocs() {
  const rows = (await _CC.usersDb.allDocs({ include_docs: true })).rows
  const users = rows.map((row) => row.doc).filter((doc) => isUserDoc(doc))
  const wishlistDocs = rows
    .map((row) => row.doc)
    .filter((doc) => doc.type === 'wishlist')

  const writes = []
  const now = new Date().toISOString()
  let migrated = 0

  for (const user of users) {
    const userWishlists = wishlistDocs.filter(
      (wishlist) => wishlist.ownerUserId === user._id,
    )
    let defaultWishlist = userWishlists.find(
      (wishlist) => wishlist.id === user.defaultWishlistId,
    )
    defaultWishlist ??= userWishlists.find((wishlist) => wishlist.isDefault)

    if (!defaultWishlist) {
      const id = defaultWishlistIdForUser(user._id)
      defaultWishlist = {
        _id: `wishlist:${id}`,
        type: 'wishlist',
        id,
        ownerUserId: user._id,
        name: 'Wishlist',
        description: '',
        visibility: 'public',
        allowedUsers: [],
        items: Array.isArray(user.wishlist) ? user.wishlist : [],
        isDefault: true,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      }
      writes.push(defaultWishlist)
      userWishlists.push(defaultWishlist)
      migrated += 1
    }

    let changedUser = false
    if (user.defaultWishlistId !== defaultWishlist.id) {
      user.defaultWishlistId = defaultWishlist.id
      changedUser = true
    }

    const wishlistIds = userWishlists.map((wishlist) => wishlist.id)
    if (
      JSON.stringify(user.wishlistIds ?? []) !== JSON.stringify(wishlistIds)
    ) {
      user.wishlistIds = wishlistIds
      changedUser = true
    }

    const extraDefaults = userWishlists.filter(
      (wishlist) => wishlist.isDefault && wishlist.id !== defaultWishlist.id,
    )
    for (const wishlist of extraDefaults) {
      wishlist.isDefault = false
      wishlist.updatedAt = now
      writes.push(wishlist)
    }
    if (!defaultWishlist.isDefault) {
      defaultWishlist.isDefault = true
      defaultWishlist.updatedAt = now
      writes.push(defaultWishlist)
    }

    if (changedUser) writes.push(user)
  }

  if (writes.length > 0) {
    console.log(
      `Migrating users to wishlist documents (${writes.length} writes)`,
    )
    const result = await _CC.usersDb.bulkDocs(writes)
    const failures = result.filter((row) => row.error)
    if (failures.length > 0) {
      console.error('Wishlist migration failed', failures)
      throw new Error('Wishlist migration failed')
    }
  }

  if (migrated > 0) {
    console.log(`Migrated ${migrated} users to default wishlist documents`)
  }
}

function defaultWishlistIdForUser(username) {
  return `default-${Buffer.from(username).toString('base64url')}`
}

function isUserDoc(doc) {
  return doc.type !== 'wishlist' && !doc._id?.startsWith('_design/')
}
