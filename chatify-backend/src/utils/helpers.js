const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const requestMeta = (req) => ({ userAgent: req.get('user-agent'), ip: req.ip });

module.exports = { escapeRegex, requestMeta };
