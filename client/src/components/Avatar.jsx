export default function Avatar({ user, size = 24, ring = '' }) {
  const s = { width: size, height: size, fontSize: size * 0.4 };
  const initials = (user?.name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return user?.avatarUrl ? (
    <img src={user.avatarUrl} alt={user.name} title={user.name} style={s} className={`rounded-full bg-card object-cover ${ring}`} />
  ) : (
    <span title={user?.name} style={s} className={`inline-flex items-center justify-center rounded-full bg-brand/30 font-semibold text-white ${ring}`}>{initials}</span>
  );
}
