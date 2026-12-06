/**
 * LOCAL DEV WORKAROUND — not imported by the app, never used in production.
 *
 * Some home routers fail to resolve fresh *.neon.tech hostnames. When the system
 * resolver fails, this retries the lookup through public DNS, for this Node
 * process only. Use it with:  NODE_OPTIONS="--require ./scripts/dev-dns.cjs"
 * Permanent fix: set the OS DNS servers to 8.8.8.8 / 1.1.1.1.
 */
const dns = require("node:dns");

const resolver = new dns.Resolver();
resolver.setServers(["8.8.8.8", "1.1.1.1"]);

const systemLookup = dns.lookup;

dns.lookup = function lookup(hostname, options, callback) {
  const cb = typeof options === "function" ? options : callback;
  const opts = typeof options === "function" ? {} : options || {};

  systemLookup.call(dns, hostname, options, (err, address, family) => {
    if (!err || !/\.neon\.tech$/.test(hostname)) return cb(err, address, family);

    resolver.resolve4(hostname, (resolveErr, addresses) => {
      if (resolveErr || !addresses?.length) return cb(err);
      if (opts.all) return cb(null, addresses.map((a) => ({ address: a, family: 4 })));
      cb(null, addresses[0], 4);
    });
  });
};
