// Best-effort audit logging. Never blocks or fails the primary mutation.

const AuditLog = require('../models/AuditLog');

async function logAdminAction(req, { action, entity, entityId, before, after, meta } = {}) {
  try {
    await AuditLog.create({
      actor: req.user ? req.user._id : undefined,
      actorEmail: req.user ? req.user.email : undefined,
      action,
      entity,
      entityId: entityId === undefined || entityId === null ? '' : String(entityId),
      before,
      after,
      ip: req.ip,
      meta,
    });
  } catch (error) {
    console.error('Unable to write audit log:', error.message);
  }
}

module.exports = { logAdminAction };
