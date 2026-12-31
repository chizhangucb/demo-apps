// MuJoCo's loader imports Node's "module" only when it runs under Node; the browser bundle gets this instead.
export const createRequire = () => undefined;
