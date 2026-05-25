/* eslint-env browser */
async function animateCSS(node, animationName) {
  return await new Promise((resolve) => {
    node.classList.add('animated', animationName)

    function handleAnimationEnd() {
      node.classList.remove('animated', animationName)
      node.removeEventListener('animationend', handleAnimationEnd)

      resolve()
    }

    node.addEventListener('animationend', handleAnimationEnd)
  })
}

// These move function are stolen from
// https://stackoverflow.com/a/34914096
function moveUp(element) {
  if (element.previousElementSibling) {
    element.parentNode.insertBefore(element, element.previousElementSibling)
  }
}
function moveDown(element) {
  if (element.nextElementSibling) {
    element.parentNode.insertBefore(element.nextElementSibling, element)
  }
}

function listen(element, upOrDown) {
  element.addEventListener('submit', async (event) => {
    try {
      event.preventDefault()

      const tr = event.currentTarget.parentElement.parentElement
      const otherTr = upOrDown === 'up' ? tr.previousSibling : tr.nextSibling
      const numItems = tr.parentElement.rows.length

      const res = fetch(
        `/api/wishlist/${document.querySelector('[type="data/user_id"]').textContent}/${document.querySelector('[type="data/wishlist_id"]').textContent}/${tr.id}/move/${upOrDown}`,
        {
          method: 'post',
          credentials: 'include',
        },
      )

      await Promise.all([
        animateCSS(tr, 'zoomOut'),
        animateCSS(otherTr, 'zoomOut'),
      ])

      tr.style.visibility = 'hidden'
      otherTr.style.visibility = 'hidden'

      const data = await (await res).json()
      if (data.error) throw new Error(data.error)

      const rankEl1 = tr.querySelector('.rank')
      const rankNum1 = Number(rankEl1.textContent)
      const rankEl2 = otherTr.querySelector('.rank')
      const rankNum2 = Number(rankEl2.textContent)
      if (upOrDown === 'up') {
        moveUp(tr)
        rankEl1.textContent = rankNum1 - 1
        rankEl2.textContent = rankNum2 + 1
      } else if (upOrDown === 'down') {
        moveDown(tr)
        rankEl1.textContent = rankNum1 + 1
        rankEl2.textContent = rankNum2 - 1
      }

      for (const tr of document.querySelector('tbody.wishlist-items')
        .children) {
        const rank = Number(tr.querySelector('.rank').textContent)
        tr.querySelector('.upForm > div > div > button').disabled = rank === 1
        tr.querySelector('.topForm > div > div > button').disabled = rank === 1
        tr.querySelector('.downForm > div > div > button').disabled =
          rank === numItems
        tr.querySelector('.bottomForm > div > div > button').disabled =
          rank === numItems
      }

      tr.style.visibility = 'visible'
      otherTr.style.visibility = 'visible'

      await Promise.all([
        animateCSS(tr, 'zoomIn'),
        animateCSS(otherTr, 'zoomIn'),
      ])

      return false
    } catch (error) {
      alert(error.message)
      location.reload()
      throw error // probably useless but just in case reload doesn't do anything
    }
  })
}

setTimeout(() => {
  document.querySelectorAll('.upForm').forEach((element) => {
    listen(element, 'up')
  })
  document.querySelectorAll('.downForm').forEach((element) => {
    listen(element, 'down')
  })
}, 0)

function priceToFloat(input) {
  let cleanedInput = input.replace(/[^\d.,-]/g, '')

  // Handle European decimal format where comma is used as decimal separator
  if (cleanedInput.includes(',')) {
    if (cleanedInput.includes('.')) {
      // If both comma and dot exist, assume dot is for thousands and comma is for decimals
      cleanedInput = cleanedInput.replace(/\./g, '').replace(',', '.')
    } else {
      // If only comma exists, replace it with a dot for decimal conversion
      cleanedInput = cleanedInput.replace(',', '.')
    }
  }
  // Parse and convert to float
  const result = parseFloat(cleanedInput)
  // Return NaN if the result is not a valid number
  return isNaN(result) ? null : result
}

document.addEventListener('DOMContentLoaded', () => {
  let sortBy = 'rank'
  const priceArrow = document.getElementById('price-arrow')
  const sortByPrice = document.getElementById('sort-price')
  if (!priceArrow || !sortByPrice) return

  function updateArrow(column, order) {
    if (column === 'price') {
      priceArrow.className = order === 'rank' ? '' : 'fas fa-arrow-down'
    }
  }

  sortByPrice.parentElement.addEventListener('click', (e) => {
    e.preventDefault()

    const table = document.getElementById('wishlist-table')
    const tbody = table.querySelector('tbody')
    const rows = Array.from(tbody.querySelectorAll('tr'))
    sortBy = sortBy === 'rank' ? 'price' : 'rank'

    const sortedRows = rows.sort((a, b) => {
      if (sortBy === 'rank') {
        const rankA = Number(a.querySelector('.rank').textContent)
        const rankB = Number(b.querySelector('.rank').textContent)
        return rankA - rankB
      } else if (sortBy === 'price') {
        const priceA = priceToFloat(a.querySelector('.price').textContent)
        const priceB = priceToFloat(b.querySelector('.price').textContent)
        return priceB - priceA
      } else {
        throw new Error('Invalid sort order')
      }
    })

    tbody.innerHTML = ''
    sortedRows.forEach((row) => tbody.appendChild(row))
    updateArrow('price', sortBy)
  })
})

document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('allowed-users-modal')
  const hiddenInput = document.getElementById('allowed-users-input')
  const displayInput = document.getElementById('allowed-users-display')
  const searchInput = document.getElementById('allowed-users-search')
  const tagsContainer = document.getElementById('allowed-users-tags')
  const resultsDropdown = document.getElementById('allowed-users-results')
  const resultsContent = document.getElementById(
    'allowed-users-results-content',
  )
  const baseUrl =
    document.querySelector('[type="data/base_url"]')?.textContent ?? '/'
  const currentUser =
    document.querySelector('[type="data/user_id"]')?.textContent ?? ''
  const ownerUser = modal?.dataset.ownerUser ?? ''
  const noUsersText = modal?.dataset.noUsersText ?? 'No users found'

  if (
    !modal ||
    !hiddenInput ||
    !displayInput ||
    !searchInput ||
    !tagsContainer ||
    !resultsDropdown ||
    !resultsContent
  ) {
    return
  }

  let savedUsers = parseUsers(hiddenInput.value)
  let selectedUsers = [...savedUsers]
  let highlightedIndex = -1
  let currentResults = []
  let debounceTimer

  displayInput.addEventListener('click', openModal)
  displayInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openModal()
    }
  })
  document.querySelectorAll('[data-allowed-users-close]').forEach((element) => {
    element.addEventListener('click', closeModal)
  })
  document
    .getElementById('allowed-users-save')
    ?.addEventListener('click', saveSelection)

  searchInput.addEventListener('input', () => {
    window.clearTimeout(debounceTimer)
    const query = searchInput.value.trim()
    if (query.length < 2) {
      hideResults()
      return
    }
    debounceTimer = window.setTimeout(() => searchUsers(query), 250)
  })

  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveHighlight(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveHighlight(-1)
    } else if (event.key === 'Enter') {
      if (highlightedIndex >= 0 && currentResults[highlightedIndex]) {
        event.preventDefault()
        addUser(currentResults[highlightedIndex].username)
      }
    } else if (event.key === 'Escape') {
      event.preventDefault()
      hideResults()
    } else if (
      event.key === 'Backspace' &&
      searchInput.value === '' &&
      selectedUsers.length > 0
    ) {
      selectedUsers.pop()
      renderTags()
    }
  })

  function parseUsers(value) {
    return [
      ...new Set(
        value
          .split(',')
          .map((user) => user.trim())
          .filter(Boolean)
          .filter((user) => user !== currentUser && user !== ownerUser),
      ),
    ]
  }

  function openModal() {
    selectedUsers = [...savedUsers]
    renderTags()
    searchInput.value = ''
    hideResults()
    modal.classList.add('is-active')
    searchInput.focus()
  }

  function closeModal() {
    selectedUsers = [...savedUsers]
    renderTags()
    hideResults()
    modal.classList.remove('is-active')
  }

  function saveSelection() {
    selectedUsers = parseUsers(selectedUsers.join(','))
    savedUsers = [...selectedUsers]
    renderSavedUsers()
  }

  function renderSavedUsers() {
    hiddenInput.value = savedUsers.join(', ')
    displayInput.value = savedUsers.join(', ')
  }

  function renderTags() {
    tagsContainer.innerHTML = ''
    for (const username of selectedUsers) {
      const tag = document.createElement('span')
      tag.className = 'tag is-info is-medium'
      tag.textContent = username

      const removeButton = document.createElement('button')
      removeButton.type = 'button'
      removeButton.className = 'delete is-small'
      removeButton.setAttribute('aria-label', `Remove ${username}`)
      removeButton.addEventListener('click', () => removeUser(username))

      tag.appendChild(removeButton)
      tagsContainer.appendChild(tag)
    }
  }

  function removeUser(username) {
    selectedUsers = selectedUsers.filter((user) => user !== username)
    renderTags()
    searchUsers(searchInput.value.trim())
  }

  function addUser(username) {
    if (
      !username ||
      username === currentUser ||
      username === ownerUser ||
      selectedUsers.includes(username)
    ) {
      return
    }
    selectedUsers.push(username)
    searchInput.value = ''
    renderTags()
    hideResults()
    searchInput.focus()
  }

  async function searchUsers(query) {
    if (query.length < 2) {
      hideResults()
      return
    }

    const response = await fetch(
      `${baseUrl}api/users/search?q=${encodeURIComponent(query)}`,
      { credentials: 'include' },
    )
    const users = await response.json()
    currentResults = users.filter(
      (user) =>
        user.username !== currentUser &&
        user.username !== ownerUser &&
        !selectedUsers.includes(user.username),
    )
    highlightedIndex = currentResults.length > 0 ? 0 : -1
    renderResults()
  }

  function renderResults() {
    resultsContent.innerHTML = ''
    if (currentResults.length === 0) {
      const empty = document.createElement('span')
      empty.className = 'dropdown-item has-text-grey'
      empty.textContent = noUsersText
      resultsContent.appendChild(empty)
      resultsDropdown.classList.add('is-active')
      return
    }

    currentResults.forEach((user, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `button dropdown-item is-text ${
        index === highlightedIndex ? 'is-active' : ''
      }`
      button.textContent = user.displayName || user.username
      button.addEventListener('mousedown', (event) => {
        event.preventDefault()
        addUser(user.username)
      })
      resultsContent.appendChild(button)
    })
    resultsDropdown.classList.add('is-active')
  }

  function hideResults() {
    highlightedIndex = -1
    currentResults = []
    resultsContent.innerHTML = ''
    resultsDropdown.classList.remove('is-active')
  }

  function moveHighlight(direction) {
    if (currentResults.length === 0) return
    highlightedIndex =
      (highlightedIndex + direction + currentResults.length) %
      currentResults.length
    renderResults()
  }
})

function _toggleMenu(button) {
  const menu = button.nextElementSibling
  menu.classList.toggle('active')
}
