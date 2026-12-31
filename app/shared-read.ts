// Only for public, read-only data. Never share identity, rosters or payment decisions.
export function sharedRead<T>(ttl: number, read: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  let expires = 0;
  return () => {
    if (!pending || Date.now() >= expires) {
      expires = Infinity;
      pending = read().then(
        (value) => {
          expires = Date.now() + ttl;
          return value;
        },
        (error) => {
          pending = undefined;
          throw error;
        },
      );
    }
    return pending;
  };
}
