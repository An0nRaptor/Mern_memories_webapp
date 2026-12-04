// One-off: give the existing demo memories a place, without re-seeding
// (re-seeding would replace their photos, likes and comments).
// Safe to re-run: it only sets `place` on demo posts that don't have one.
// Usage: node server/add-places.js
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./db.js";
import User from "./models/User.js";
import Post from "./models/Post.js";

const PLACES = {
    "Pangong at 14,000 feet": { name: "Pangong Tso, Ladakh", lat: 33.7595, lng: 78.6674 },
    "Mist and tea in Munnar": { name: "Munnar, Kerala", lat: 10.0889, lng: 77.0595 },
    "Morning walk to the Gateway": { name: "Gateway of India, Mumbai", lat: 18.922, lng: 72.8347 },
    "Finally, the Taj": { name: "Taj Mahal, Agra", lat: 27.1751, lng: 78.0421 },
    "A slow day on the backwaters": { name: "Alleppey backwaters, Kerala", lat: 9.4981, lng: 76.3388 },
    "Lost among the ruins of Hampi": { name: "Hampi, Karnataka", lat: 15.335, lng: 76.46 },
    "Palolem, off season": { name: "Palolem Beach, Goa", lat: 15.01, lng: 74.0232 },
    "Courtyards of the City Palace": { name: "City Palace, Udaipur", lat: 24.5764, lng: 73.6835 },
    "The lakes nobody tells you about": { name: "Kundala Lake, Munnar", lat: 10.141, lng: 77.202 },
    "First glimpse": { name: "Pangong Tso, Ladakh", lat: 33.718, lng: 78.5935 },
    "Gateway after sunset": { name: "Gateway of India, Mumbai", lat: 18.9218, lng: 72.835 },
    "Breakfast on the water": { name: "Kumarakom, Kerala", lat: 9.6175, lng: 76.4301 }
};

await connectDB();
console.log(`Database: ${mongoose.connection.name}`);
// Only the seed authors' posts (…@memories.dev), never real users' posts.
const authors = await User.find({ email: /@memories\.dev$/ }, { _id: 1 });
let updated = 0;
for (const [title, place] of Object.entries(PLACES)) {
    const res = await Post.updateMany(
        { title, author: { $in: authors.map(a => a._id) }, "place.name": { $exists: false } },
        { $set: { place } },
        { timestamps: false }
    );
    updated += res.modifiedCount;
}
console.log(`Added a place to ${updated} demo memories.`);
await mongoose.disconnect();
