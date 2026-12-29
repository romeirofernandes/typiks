# contributing

small fixes, just open a pull request. for a new feature or a change to how something looks, open an issue first so you don't build something that won't go in.

setup is in the [README](README.md).

## before you open a pull request

```sh
cd backend && npx vitest run
cd frontend && npm run lint && npm run build
```

lint has a few fast refresh warnings already, just don't add errors. say what you changed and why, and add a screenshot if it's something you can see.

## things to know

- the rules of a race are only in `shared/race.js`, and the browser and the server both run it. change a rule there, never in one of them
- never edit the word list in `shared/race-words.js`. add a new list and raise `WORDS_VERSION`, or old recordings play over the wrong words
- nothing renders in React while someone is typing. `RaceScreen.jsx` moves everything in one loop, so a key press never waits for a render
- every shortcut is a `<Key k="R" />` next to the thing it presses, there's no list of them anywhere
- look in `src/components/ui` and `src/components/motion` before making a new button, dialog or input. no browser date, time or select controls
- database changes are a new numbered file in `backend/migrations`, never an edit to an old one. `backend/src/db/schema.js` has to match
- no personal data, in the database or in git. usernames are chosen or made up

## where to look

- `docs/adr` has why things are the way they are, start with [0014](docs/adr/0014-races-as-key-times.md). some older ones are superseded and say so at the top
- `docs/glossary.md` has what the words mean
- `frontend/README.md` has what's in each folder of the site
