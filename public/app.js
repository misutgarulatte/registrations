// Opens and closes dialogs, dismisses the toast and guards against double submits.
const required = document.querySelector("dialog[data-required]")
// For browsers without closedby; Chromium ignores this before any interaction.
required?.addEventListener("cancel", (event) => event.preventDefault())
required?.showModal()

document.addEventListener("click", ({ target }) => {
  // A click on the dialog element itself landed on its backdrop.
  if (target instanceof HTMLDialogElement) {
    if (target !== required) target.close()
    return
  }

  const button = target.closest("button")
  if (!button) return
  if ("dismiss" in button.dataset) button.closest(".toast").remove()
  if ("close" in button.dataset) {
    const dialog = button.closest("dialog")
    // The server shows the notice until this cookie from login is gone.
    if (dialog === required) document.cookie = "notice=; Max-Age=0; Path=/"
    dialog.close()
  }
  if (button.dataset.open) {
    button.closest("dialog")?.close()
    document.getElementById(button.dataset.open).showModal()
  }
})

document.addEventListener("submit", ({ submitter }) => {
  if (!submitter?.dataset.pending) return
  submitter.disabled = true
  submitter.textContent = submitter.dataset.pending
})

// The back button can restore a page with stale seats and a disabled button.
window.addEventListener("pageshow", ({ persisted }) => {
  if (persisted) location.reload()
})

const toast = document.querySelector(".toast")
if (toast) {
  const delay = toast.classList.contains("toast-error") ? 5000 : 3000
  setTimeout(() => toast.remove(), delay)
}
