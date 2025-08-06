import mongoose from 'mongoose';

const scrapeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['started', 'queued', 'processing', 'completed', 'failed'],
    default: 'started'
  },
  propertyIds: {
    type: [String],
    default: []
  },
  propertiesProcessed: {
    type: Number,
    default: 0
  },
  totalProperties: {
    type: Number,
    default: 0
  },
  error: {
    type: String,
    default: null
  },
  accessToken: {
    type: String,
    default: null,
    select: false // Don't include by default for security
  },
  completedAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

export default mongoose.models.Scrape || mongoose.model('Scrape', scrapeSchema);
