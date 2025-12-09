import mongoose from 'mongoose';

const contributorSchema = new mongoose.Schema({
  repoId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Repo', 
    required: true 
  },
  fullName: { 
    type: String, 
    required: true 
  },
  username: {
    type: String,
    required: true
  },
  avatarUrl: String,
  contributions: {
    type: Number,
    default: 0
  },
  profileUrl: String,
  lastUpdated: { 
    type: Date, 
    default: Date.now 
  }
});

contributorSchema.index({ repoId: 1, contributions: -1 });
contributorSchema.index({ fullName: 1, username: 1 }, { unique: true });

export default mongoose.model('Contributor', contributorSchema);
