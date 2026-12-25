const ADJECTIVES = ['Swift', 'Quick', 'Bold', 'Fierce', 'Clever', 'Lucky', 'Zippy', 'Daring', 'Jolly', 'Turbo', 'Rapid', 'Chill', 'Ninja', 'Cosmic', 'Neon', 'Pixel', 'Savage', 'Smoky', 'Frosty', 'Golden'];
const ANIMALS = ['Fox', 'Tiger', 'Hawk', 'Wolf', 'Falcon', 'Panther', 'Cheetah', 'Dragon', 'Lynx', 'Otter', 'Panda', 'Rabbit', 'Koala', 'Lion', 'Owl', 'Shark', 'Viper', 'Whale', 'Cobra', 'Zebra'];

const below = (limit) => crypto.getRandomValues(new Uint32Array(1))[0] % limit;

/** "SwiftOtter4821" */
export const randomUsername = () => `${ADJECTIVES[below(ADJECTIVES.length)]}${ANIMALS[below(ANIMALS.length)]}${1000 + below(9000)}`;

/** The table wants an address for everyone. We keep nobody's real one: Firebase has it, and nothing here needs it. */
export const placeholderEmail = (uid) => `guest-${uid}@guest.typiks`;
