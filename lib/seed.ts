import type { Db, Profile, Swipe } from "./types";

export const CURRENT_USER_ID = "me";

const photo = (gender: "men" | "women", n: number) =>
  `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;

type SeedRow = [
  id: string,
  name: string,
  age: number,
  gender: "men" | "women",
  photoNo: number,
  city: string,
  college: string | undefined,
  bio: string,
  interests: string[],
];

// prettier-ignore
const ROWS: SeedRow[] = [
  ["p01", "Aanya", 21, "women", 44, "Mumbai", "St. Xavier's College", "Chai over coffee, always. Will judge your playlist kindly.", ["Indie music", "Chai", "Poetry"]],
  ["p02", "Kabir", 22, "men", 32, "Bengaluru", "RV College of Engineering", "Building side projects at 2am. Ask me about my mechanical keyboard.", ["Coding", "Keyboards", "Cricket"]],
  ["p03", "Ishita", 20, "women", 65, "Delhi", "Lady Shri Ram College", "Debate team captain. I will win the argument about pineapple pizza.", ["Debating", "Pizza", "Theatre"]],
  ["p04", "Vihaan", 23, "men", 75, "Pune", "COEP", "Weekend trekker, weekday overthinker.", ["Trekking", "Photography", "Podcasts"]],
  ["p05", "Myra", 21, "women", 12, "Hyderabad", "BITS Hyderabad", "Looking for someone to split momos with. Non-negotiable.", ["Food", "Anime", "Badminton"]],
  ["p06", "Arjun", 24, "men", 11, "Chennai", "IIT Madras", "Filter coffee evangelist. Part-time guitarist.", ["Guitar", "Coffee", "F1"]],
  ["p07", "Saanvi", 19, "women", 26, "Kolkata", "Jadavpur University", "Film club regular. Satyajit Ray > everyone.", ["Cinema", "Sketching", "Books"]],
  ["p08", "Reyansh", 22, "men", 52, "Ahmedabad", "NID", "Designer who notices bad kerning everywhere.", ["Design", "Typography", "Cycling"]],
  ["p09", "Diya", 22, "women", 33, "Jaipur", undefined, "Collecting sunsets and bad puns.", ["Travel", "Puns", "Yoga"]],
  ["p10", "Aditya", 21, "men", 67, "Manipal", "Manipal Institute of Technology", "Gym at 6am, Netflix at 6pm.", ["Fitness", "Netflix", "Football"]],
  ["p11", "Anika", 23, "women", 50, "Bengaluru", "Christ University", "Plant parent of 14. Yes, they all have names.", ["Plants", "Baking", "Indie music"]],
  ["p12", "Rohan", 20, "men", 41, "Delhi", "SRCC", "Finance nerd who secretly writes poetry.", ["Stocks", "Poetry", "Chess"]],
  ["p13", "Kiara", 21, "women", 17, "Goa", undefined, "Beach person in a mountain-person world.", ["Surfing", "Music festivals", "Dogs"]],
  ["p14", "Ayaan", 22, "men", 22, "Mumbai", "IIT Bombay", "Mood Indigo volunteer. Will drag you to every concert.", ["Concerts", "Coding", "Street food"]],
  ["p15", "Navya", 20, "women", 68, "Chandigarh", "Panjab University", "Dancing is my cardio. Bhangra or nothing.", ["Dance", "Punjabi music", "Road trips"]],
  ["p16", "Krish", 23, "men", 85, "Indore", "IIM Indore", "Case comps by day, stand-up open mics by night.", ["Comedy", "Business", "Basketball"]],
  ["p17", "Tara", 22, "women", 90, "Pune", "Symbiosis", "Bookstore wanderer. Tell me your favourite book and I'll tell you who you are.", ["Books", "Coffee", "Journaling"]],
  ["p18", "Shaurya", 21, "men", 8, "Lucknow", undefined, "Kebab connoisseur. Lucknow is the best food city, fight me.", ["Food", "History", "Cricket"]],
  ["p19", "Meera", 24, "women", 5, "Kochi", undefined, "Marine biology grad. I talk to fish.", ["Ocean", "Scuba", "Science"]],
  ["p20", "Dev", 20, "men", 3, "Bengaluru", "PES University", "Hackathon addict. Last one I slept under a table.", ["Hackathons", "Gaming", "Coffee"]],
  ["p21", "Riya", 21, "women", 79, "Delhi", "Miranda House", "Amateur astronomer. Let's stargaze from a terrace.", ["Astronomy", "Poetry", "Photography"]],
  ["p22", "Atharv", 22, "men", 46, "Nagpur", "VNIT", "Orange city, sweet guy. Mostly.", ["Biking", "Music", "Movies"]],
  ["p23", "Zara", 23, "women", 21, "Hyderabad", "University of Hyderabad", "Biryani is a personality trait.", ["Food", "K-dramas", "Painting"]],
  ["p24", "Ishaan", 19, "men", 15, "Vellore", "VIT", "First-year, already planning the fest.", ["Events", "EDM", "Football"]],
  ["p25", "Pari", 20, "women", 57, "Mumbai", "NMIMS", "Thrift-store treasure hunter.", ["Fashion", "Thrifting", "Photography"]],
  ["p26", "Vivaan", 24, "men", 60, "Gurugram", undefined, "Product manager. I will roadmap our first date.", ["Startups", "Running", "Podcasts"]],
  ["p27", "Aadhya", 22, "women", 36, "Mysuru", undefined, "Classical vocalist with a soft spot for Coldplay.", ["Singing", "Music", "Yoga"]],
  ["p28", "Neel", 21, "men", 29, "Kolkata", "Presidency University", "Quizzer. I know a weird amount about flags.", ["Quizzing", "Geography", "Football"]],
  ["p29", "Sara", 23, "women", 39, "Bengaluru", "IISc", "PhD student. Ask me about proteins (please).", ["Science", "Climbing", "Board games"]],
  ["p30", "Yash", 22, "men", 54, "Surat", undefined, "Kite festival champion three years running.", ["Kites", "Food", "Travel"]],
  ["p31", "Ira", 20, "women", 3, "Dehradun", "Doon University", "Hills, hot chocolate, and long walks.", ["Hiking", "Reading", "Dogs"]],
  ["p32", "Aryan", 23, "men", 71, "Delhi", "DTU", "Robotics club lead. My robot has more personality than me.", ["Robotics", "Anime", "Gaming"]],
];

/**
 * Seeded profiles that have already liked the logged-in user, so mutual matches can
 * happen in a demo. Spread across the feed so their position gives nothing away.
 */
export const SEEDED_ADMIRER_IDS = ["p03", "p06", "p11", "p14", "p17", "p21", "p26", "p29"];

export function seedProfiles(): Profile[] {
  return ROWS.map(([id, name, age, gender, photoNo, city, college, bio, interests]) => ({
    id,
    name,
    age,
    photo: photo(gender, photoNo),
    bio,
    city,
    ...(college ? { college } : {}),
    interests,
  }));
}

export function createSeedDb(now: Date = new Date()): Db {
  const me: Profile = {
    id: CURRENT_USER_ID,
    name: "You",
    age: 21,
    photo: "",
    bio: "",
    city: "Bengaluru",
    interests: [],
  };

  const swipes: Swipe[] = SEEDED_ADMIRER_IDS.map((id, i) => ({
    swiperId: id,
    targetId: CURRENT_USER_ID,
    action: "like",
    // Pretend these likes happened over the last few days.
    createdAt: new Date(now.getTime() - (i + 1) * 6 * 60 * 60 * 1000).toISOString(),
  }));

  return { version: 1, currentUserId: CURRENT_USER_ID, users: [me, ...seedProfiles()], swipes };
}
