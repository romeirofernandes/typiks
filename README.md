# typiks

a 15 second typing race against another person. you both get the same words at the same moment, and whoever types more letters wins.

play it at https://typiks.vercel.app - it's free, and you can test your speed without an account.

![a race in typiks, you on the left and your rival fading behind you](docs/images/race.jpg)

## how a race works

a 3 second countdown, then you both type the same english words. a wrong key doesn't move you forward, it waits for the right one and counts against your accuracy. so mashing the keyboard won't save you.

if you both type the same number of letters, whoever got there first wins.

## what you can do

- race whoever is looking for a race right now, at 15 seconds, for rating
- make a room for up to 8 people, 15, 30 or 60 seconds, solo or in up to 4 teams
- run the daily race, same words for everyone and only one try
- send someone a race you already ran, they don't need an account to try and beat it
- play on your phone (phones only race phones, so the ratings stay separate)

it's still early, so there isn't always someone online. if nobody shows up in about 5 seconds you race a recording or the computer - it's always labelled and never changes your rating.

## how it's built

the whole race is one list: when each letter landed, in ms after the start. speed, accuracy, replays, challenges and the daily all come out of that list.

the rules live in `shared/race.js` and the browser and the server run the same file, so they can't disagree about a score. the browser keeps your keys and the server keeps the clock, so losing your wifi for a moment doesn't lose you the race.

- frontend - React 19, Vite, Tailwind CSS, Motion, and WebGL for the light behind the race
- backend - Cloudflare Workers with Hono, and Durable Objects for the live races
- database - Cloudflare D1 with Drizzle
- sign in - Firebase (guests too)

```
frontend/   the site
backend/    the api, matchmaking and live races
shared/     the rules of a race and the words
docs/adr/   why things are the way they are
```

if you only read one of the docs, read [0014](docs/adr/0014-races-as-key-times.md).

## run it locally

you need Node and a Firebase project of your own, with anonymous sign in turned on.

start with the backend. put your Firebase project id in `backend/wrangler.jsonc` as `FIREBASE_PROJECT_ID`, then -

```sh
cd backend
npm install
npx wrangler d1 migrations apply typiks --local
npm run dev
```

then the site, in another terminal. fill in the `VITE_FIREBASE_*` values after copying the file -

```sh
cd frontend
cp .env.example .env
npm install
npm run dev
```

to race yourself, open it in two different browsers. two tabs are the same player.

want to change something? [CONTRIBUTING.md](CONTRIBUTING.md) has the checks to run and the few things that'll bite you.

found a bug, or typed something ridiculous? open an issue and tell me your wpm :)
