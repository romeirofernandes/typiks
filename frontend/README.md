# typiks, the site

React 19 and Vite. The rules of a race live in `../shared` and are the same code the server runs.

```sh
npm install
npm run dev      # needs the backend running, and .env
npm run lint
npm run build
```

`.env` needs `VITE_SERVER_URL` and the `VITE_FIREBASE_*` values. `VITE_DEV=1` turns on react-scan and react-grab while developing. They are never part of a build.

- `src/front` the landing page with its machine, sign in, sign up, forgot password
- `src/race` one race on screen: typing, the three looks, the result
- `src/pages` everything behind the sidebar
- `src/components/motion`, `src/components/ui` beUI components and the few of our own
- `src/sound` the key recording and the race sounds

Why things are the way they are: `../docs/adr`, starting with 0014.
