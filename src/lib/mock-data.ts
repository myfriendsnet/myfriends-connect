export type MockUser = {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  country: string;
  status: "active" | "idle" | "suspended";
  peers: number;
  joined: string;
};

const portrait = (g: "men" | "women", n: number) =>
  `https://randomuser.me/api/portraits/${g}/${n}.jpg`;

export const USERS: MockUser[] = [
  { id: "u-1041", name: "Sofia Marchetti", handle: "@sofiam", avatar: portrait("women", 44), country: "Italy", status: "active", peers: 412, joined: "2025-02-14" },
  { id: "u-1042", name: "Daniel Okafor", handle: "@dokafor", avatar: portrait("men", 32), country: "Nigeria", status: "active", peers: 189, joined: "2025-03-02" },
  { id: "u-1043", name: "Yuki Tanaka", handle: "@yukit", avatar: portrait("women", 68), country: "Japan", status: "idle", peers: 76, joined: "2025-03-19" },
  { id: "u-1044", name: "Lucas Almeida", handle: "@lucasa", avatar: portrait("men", 12), country: "Brazil", status: "active", peers: 654, joined: "2025-01-08" },
  { id: "u-1045", name: "Amira Haddad", handle: "@amirah", avatar: portrait("women", 21), country: "Morocco", status: "active", peers: 233, joined: "2025-04-11" },
  { id: "u-1046", name: "Jonas Weber", handle: "@jweber", avatar: portrait("men", 76), country: "Germany", status: "suspended", peers: 41, joined: "2025-02-27" },
  { id: "u-1047", name: "Priya Nair", handle: "@priyan", avatar: portrait("women", 9), country: "India", status: "active", peers: 508, joined: "2024-12-05" },
  { id: "u-1048", name: "Mateo Fernández", handle: "@mateof", avatar: portrait("men", 45), country: "Argentina", status: "idle", peers: 122, joined: "2025-05-23" },
  { id: "u-1049", name: "Chloe Dubois", handle: "@chloed", avatar: portrait("women", 33), country: "France", status: "active", peers: 297, joined: "2025-01-30" },
  { id: "u-1050", name: "Ethan Brooks", handle: "@ethanb", avatar: portrait("men", 5), country: "USA", status: "active", peers: 88, joined: "2025-06-01" },
  { id: "u-1051", name: "Ha-eun Park", handle: "@haeunp", avatar: portrait("women", 57), country: "South Korea", status: "active", peers: 361, joined: "2025-02-02" },
  { id: "u-1052", name: "Omar Farouk", handle: "@omarf", avatar: portrait("men", 60), country: "Egypt", status: "idle", peers: 143, joined: "2025-04-28" },
  { id: "u-1053", name: "Ingrid Larsen", handle: "@ingridl", avatar: portrait("women", 12), country: "Norway", status: "active", peers: 205, joined: "2025-03-08" },
  { id: "u-1054", name: "Nikolai Volkov", handle: "@nvolkov", avatar: portrait("men", 22), country: "Russia", status: "active", peers: 719, joined: "2024-11-16" },
  { id: "u-1055", name: "Leila Ahmadi", handle: "@leilaa", avatar: portrait("women", 75), country: "Iran", status: "suspended", peers: 30, joined: "2025-05-09" },
  { id: "u-1056", name: "Tomás Rivera", handle: "@tomasr", avatar: portrait("men", 90), country: "Mexico", status: "active", peers: 167, joined: "2025-06-18" },
  { id: "u-1057", name: "Anna Kowalska", handle: "@annak", avatar: portrait("women", 90), country: "Poland", status: "active", peers: 251, joined: "2025-01-21" },
  { id: "u-1058", name: "Kwame Mensah", handle: "@kwamem", avatar: portrait("men", 51), country: "Ghana", status: "idle", peers: 64, joined: "2025-07-02" },
  { id: "u-1059", name: "Elif Demir", handle: "@elifd", avatar: portrait("women", 26), country: "Türkiye", status: "active", peers: 389, joined: "2025-02-19" },
  { id: "u-1060", name: "Marco Silva", handle: "@marcos", avatar: portrait("men", 40), country: "Portugal", status: "active", peers: 132, joined: "2025-04-04" },
  { id: "u-1061", name: "Nadia Petrova", handle: "@nadiap", avatar: portrait("women", 65), country: "Bulgaria", status: "active", peers: 174, joined: "2025-05-15" },
  { id: "u-1062", name: "Aiden Clarke", handle: "@aidenc", avatar: portrait("men", 18), country: "Ireland", status: "active", peers: 96, joined: "2025-06-27" },
];

export type MockPost = {
  id: string;
  author: MockUser;
  time: string;
  text: string;
  likes: number;
  comments: number;
  relays: number;
};

export const POSTS: MockPost[] = [
  {
    id: "p1",
    author: USERS[0],
    time: "12m",
    text: "Just moved my whole identity to a new phone by scanning one QR code. No password reset, no support ticket, no e-mail. This is how it should have always worked.",
    likes: 312,
    comments: 24,
    relays: 41,
  },
  {
    id: "p2",
    author: USERS[3],
    time: "48m",
    text: "Our study group of 14 people stayed fully connected through yesterday's outage — local mesh kept the notes flowing while everything else was down. 🛰️",
    likes: 891,
    comments: 76,
    relays: 208,
  },
  {
    id: "p3",
    author: USERS[6],
    time: "2h",
    text: "Ran the numbers: my feed loaded 0 trackers today. Zero. I forgot what a quiet timeline feels like.",
    likes: 1204,
    comments: 132,
    relays: 356,
  },
  {
    id: "p4",
    author: USERS[10],
    time: "5h",
    text: "Hosting a photo walk in Seoul this Saturday — sharing the album peer-to-peer, so it stays with the people who were actually there.",
    likes: 445,
    comments: 58,
    relays: 62,
  },
  {
    id: "p5",
    author: USERS[8],
    time: "8h",
    text: "Translated the interface into Breton over the weekend. Took three evenings and one very patient grandmother. 30 languages shipped, hundreds to go.",
    likes: 2310,
    comments: 214,
    relays: 512,
  },
];

export const GROWTH = [
  { month: "Jan", users: 42, peers: 118 },
  { month: "Feb", users: 68, peers: 190 },
  { month: "Mar", users: 96, peers: 289 },
  { month: "Apr", users: 141, peers: 402 },
  { month: "May", users: 205, peers: 588 },
  { month: "Jun", users: 288, peers: 811 },
  { month: "Jul", users: 391, peers: 1129 },
];

export const NODE_ACTIVITY = [
  { hour: "00", nodes: 320 },
  { hour: "04", nodes: 180 },
  { hour: "08", nodes: 540 },
  { hour: "12", nodes: 880 },
  { hour: "16", nodes: 1020 },
  { hour: "20", nodes: 1340 },
];

export const REGIONS = [
  { name: "Europe", value: 38 },
  { name: "Asia", value: 31 },
  { name: "Americas", value: 21 },
  { name: "Africa", value: 10 },
];

export const ADMIN_LOGS = [
  { id: "l1", time: "00:41", actor: "moderator.ada", action: "Suspended account", target: "@jweber", level: "warn" },
  { id: "l2", time: "00:12", actor: "system", action: "Relay pool rebalanced (1,284 nodes)", target: "eu-mesh", level: "info" },
  { id: "l3", time: "23:58", actor: "admin.root", action: "Enabled feature flag", target: "offline_mesh_v2", level: "info" },
  { id: "l4", time: "23:31", actor: "moderator.kai", action: "Dismissed report", target: "@leilaa", level: "info" },
  { id: "l5", time: "22:47", actor: "system", action: "Language pack published", target: "ta-IN", level: "info" },
  { id: "l6", time: "22:05", actor: "admin.root", action: "Rotated signing keys", target: "global", level: "warn" },
  { id: "l7", time: "21:19", actor: "moderator.ada", action: "Restored account", target: "@omarf", level: "info" },
];
