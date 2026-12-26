/* eslint-disable @typescript-eslint/no-require-imports */
// On Windows FAT32 drives, fs.readlink() on a regular file or directory returns
// EISDIR instead of EINVAL. Next.js build tracing only treats EINVAL, ENOENT,
// and UNKNOWN as "not a symlink", so normalize EISDIR -> EINVAL on win32.
if (process.platform === 'win32') {
  const fs = require('fs');

  const normalizeReadlinkError = (err) => {
    if (err && err.code === 'EISDIR') {
      err.code = 'EINVAL';
      err.errno = -4071;
    }
    return err;
  };

  const origReadlink = fs.readlink.bind(fs);
  fs.readlink = (targetPath, ...args) => {
    const last = args[args.length - 1];
    if (typeof last === 'function') {
      args[args.length - 1] = (err, resolved) => last(normalizeReadlinkError(err), resolved);
    }
    return origReadlink(targetPath, ...args);
  };

  const origReadlinkSync = fs.readlinkSync.bind(fs);
  fs.readlinkSync = (targetPath, ...args) => {
    try {
      return origReadlinkSync(targetPath, ...args);
    } catch (err) {
      throw normalizeReadlinkError(err);
    }
  };

  const origPromisesReadlink = fs.promises.readlink.bind(fs.promises);
  fs.promises.readlink = async (targetPath, ...args) => {
    try {
      return await origPromisesReadlink(targetPath, ...args);
    } catch (err) {
      throw normalizeReadlinkError(err);
    }
  };
}
