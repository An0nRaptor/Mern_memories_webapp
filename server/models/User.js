import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 60 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true },
        bio: { type: String, default: "", maxlength: 160 },
        following: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [], index: true },
        // Named lists of saved posts, e.g. "Kerala trip ideas".
        collections: {
            type: [
                new mongoose.Schema(
                    {
                        name: { type: String, required: true, trim: true, maxlength: 40 },
                        posts: { type: [mongoose.Schema.Types.ObjectId], ref: "Post", default: [] }
                    },
                    { timestamps: true }
                )
            ],
            default: []
        }
    },
    { timestamps: true }
);

userSchema.methods.toPublic = function () {
    return { id: this._id, name: this.name, email: this.email, bio: this.bio, createdAt: this.createdAt };
};

export default mongoose.models.User || mongoose.model("User", userSchema);
