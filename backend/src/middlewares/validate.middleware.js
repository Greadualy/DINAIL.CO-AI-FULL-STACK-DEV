/**
 * Express middleware factory for Joi request body validation.
 * Preserves unknown fields by default so extra client metadata does not break
 * existing integrations while strictly enforcing declared field constraints.
 */
const validateBody = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body || {}, {
    abortEarly: false,
    allowUnknown: true,
    stripUnknown: false,
  });

  if (error) {
    const messages = error.details.map((detail) => detail.message.replace(/"/g, "'"));
    return res.status(400).json({
      success: false,
      message: messages.join('; '),
      errors: messages,
    });
  }

  req.body = value;
  return next();
};

module.exports = {
  validateBody,
};
