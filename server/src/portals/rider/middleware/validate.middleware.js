// validate(schema)            -> checks req.body
// validate(schema, 'query')   -> checks req.query
// On success the parsed (cleaned / coerced) data replaces the original.
export const validate = (schema, source = 'body') => (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    // Express 5 makes req.query a getter-only property, so it has to be redefined rather than assigned.
    if (source === 'query') Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true, enumerable: true });
    else req[source] = result.data;
    next();
};
