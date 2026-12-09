import { Link, useNavigate } from 'react-router-dom';
import { useTrendingQuery } from '../features/trending/useTrendingQuery';
import { useSuggestedCirclesQuery, useToggleJoinCircle } from '../features/communities/useCirclesFeature';
import { useAuthStore } from '../store/auth/useAuthStore';

const TRENDING_INFO =
  'Trending hashtags are ranked by recent pulses and unique voices in your country.';

const formatScopeLabel = (scopeCountry, scopeCountryName) => {
  if (!scopeCountry || scopeCountry === 'GLOBAL') return 'TRENDING';
  return `TRENDING IN ${scopeCountryName || scopeCountry}`;
};

export const TrendingWidget = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const navigate = useNavigate();
  const {
    trends = [],
    scopeCountry,
    scopeCountryName,
  } = useTrendingQuery({ limit: 4 });
  const { suggestedCircles = [] } = useSuggestedCirclesQuery() || {};
  const joinCircleMutation = useToggleJoinCircle();

  const scopeLabel = formatScopeLabel(scopeCountry, scopeCountryName);

  return (
    <aside className="w-80 hidden xl:flex flex-col gap-6 sticky top-20 h-fit">
      {/* Trending Card */}
      <div className="glass-card rounded-2xl p-6 border border-white/10">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-bold text-xl text-text-primary">Trending Now</h3>
          <span
            className="material-symbols-outlined text-text-secondary text-[20px] cursor-help hover:text-text-primary transition-colors"
            title={TRENDING_INFO}
            aria-label={TRENDING_INFO}
            role="img"
          >
            info
          </span>
        </div>
        <div className="flex flex-col gap-6">
          {trends.map((trend, i) => {
            const tag = trend?.normalized_tag || trend?.tag;
            if (!tag) return null;

            return (
              <div key={tag} className="group">
                <div className="flex items-center justify-between text-text-secondary mb-1">
                  <span className="text-[11px] font-bold tracking-wider uppercase">
                    {i + 1} &bull; {scopeLabel}
                  </span>
                  <span className="material-symbols-outlined text-[16px] opacity-0 group-hover:opacity-100 transition-opacity">
                    more_horiz
                  </span>
                </div>
                <Link
                  to={`/hashtag/${tag}`}
                  className="inline-block font-bold text-foreground hover:text-primary transition-colors"
                >
                  #{trend?.tag || tag}
                </Link>
                <p className="text-[12px] text-text-secondary mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span>
                    {trend?.pulses_count ?? 0} Pulses &bull; {trend?.unique_authors_count ?? 0} voices
                  </span>
                  {trend?.rising_fast === true && (
                    <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                      Rising fast
                    </span>
                  )}
                </p>
              </div>
            );
          })}
          {trends.length === 0 && (
            <p className="text-sm text-text-secondary text-center py-2">No trending topics</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate('/trending')}
          className="w-full mt-6 py-3 text-primary-container font-bold text-sm hover:bg-surface-container-high rounded-xl transition-all border border-transparent hover:border-outline-variant cursor-pointer"
        >
          Show more
        </button>
      </div>

      {/* Suggested Circles */}
      <div className="glass-card rounded-2xl p-6 border border-white/10">
        <h3 className="font-bold text-xl text-text-primary mb-6">Suggested Circles</h3>
        <div className="flex flex-col gap-5">
          {suggestedCircles.map((circle) => (
            <div key={circle?.id} className="flex items-center gap-3 group">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${circle?.icon === 'policy'
                ? 'bg-gradient-to-br from-primary-container to-surface-crimson-low crimson-glow'
                : 'bg-gradient-to-br from-secondary to-on-secondary text-on-secondary font-bold'
                }`}>
                <span className="material-symbols-outlined text-[20px]">
                  {circle?.icon || 'group'}
                </span>
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="font-bold text-sm text-text-primary truncate">{circle?.name}</p>
                <p className="text-[15px] text-text-secondary">{circle?.members}</p>
              </div>
              <button
                onClick={() => isAuthenticated && joinCircleMutation.mutate(circle?.id)}
                disabled={!isAuthenticated || joinCircleMutation.isPending}
                title={!isAuthenticated ? 'Log in to join circles' : circle?.joined ? 'Joined circle' : 'Join circle'}
                className={`px-4 py-1.5 rounded-lg text-[12px] font-bold transition-all ${!isAuthenticated
                  ? 'opacity-40 cursor-not-allowed bg-surface-container-highest text-text-secondary'
                  : circle?.joined
                    ? 'bg-surface-container-highest text-text-primary hover:bg-surface-container-highest/80 active:scale-95 cursor-pointer'
                    : 'bg-text-primary text-surface hover:bg-primary-container hover:text-white transition-colors active:scale-95 cursor-pointer'
                  }`}
              >
                {circle?.joined ? 'Joined' : 'Join'}
              </button>
            </div>
          ))}
          {suggestedCircles.length === 0 && (
            <p className="text-sm text-text-secondary text-center py-2">No suggested circles</p>
          )}
        </div>
      </div>

      {/* Footer Links */}
      <div className="px-2 flex flex-wrap gap-x-4 gap-y-2">
        <Link className="text-[15px] text-text-secondary hover:text-white transition-colors" to="/privacy">Privacy Policy</Link>
        <Link className="text-[15px] text-text-secondary hover:text-white transition-colors" to="/terms">Terms of Service</Link>
        <Link className="text-[15px] text-text-secondary hover:text-white transition-colors" to="#">Cookies</Link>
        <Link className="text-[15px] text-text-secondary hover:text-white transition-colors" to="#">More...</Link>
        <p className="text-[16px] text-text-secondary w-full mt-2">© {new Date().getFullYear()} Kollective</p>
      </div>
    </aside>
  );
};
