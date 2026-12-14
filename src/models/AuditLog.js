// Audit log for sensitive admin mutations.
// Records who changed what, without storing secrets (passwords/tokens).

const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    actorEmail: {
      type: String,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    entity: {
      type: String,
      required: true,
      trim: true,
    },
    entityId: {
      type: String,
      default: '',
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
    },
    ip: {
      type: String,
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ at: -1 });
auditLogSchema.index({ entity: 1, entityId: 1 });
auditLogSchema.index({ actor: 1, at: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
