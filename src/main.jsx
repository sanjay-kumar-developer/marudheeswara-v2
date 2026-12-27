/**
 * Entry switch (v6): /admin/* lazy-loads the staff dashboard; every other
 * path lazy-loads the public site. A plain pathname check — no router
 * dependency. The two apps share nothing at runtime except the Vite build.
 */
const isAdmin = window.location.pathname.replace(/\/+$/, '').startsWith('/admin')

if (isAdmin) {
  import('./admin/AdminApp')
} else {
  import('./site')
}
