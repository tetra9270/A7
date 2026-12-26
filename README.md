# A7 Fashion

    npm install
    npm run dev      # open http://localhost:5173
    npm run build    # finished site goes into dist/

- Owner photos, WhatsApp number and size guide: `src/config.js`
- Products, prices and stock come live from the A7 backend. A saved copy is used if it cannot be reached (`src/store.js`).
- Checkout sends the bag to the A7 store account, then opens `/checkout` on a7fashion.in. The backend only accepts requests from approved addresses: www.a7fashion.in works, any other domain (including a subdomain) must first be added to its CORS list.
- This site does not include login, checkout, orders or admin pages. Keep the existing app running for those.
- 3D scenes: `src/three/`. Lottie animations, including the logo: `src/lotties.js`.
