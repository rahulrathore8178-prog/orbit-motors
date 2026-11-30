// validate(schema)            -> checks req.body
// validate(schema, 'query')   -> checks req.query
// On success the parsed (cleaned / coerced) data replaces the original.
export const validate = (schema, source = 'body') => (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    req[source] = result.data;
    next();
};
