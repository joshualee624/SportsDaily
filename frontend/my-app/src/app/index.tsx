import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Animated,
  Easing,
  AccessibilityInfo,
} from 'react-native';

const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes use either for testing
//const REFRESH_INTERVAL = 10 * 1000; // 10 seconds 

type Game = {
  id: number;
  date: string;
  time: string;
  timestamp: number;
  status: string;
  status_short: string;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  home_logo: string;
  away_logo: string;
};

function formatSelectedDate(dateString: string) {
  const date = new Date(`${dateString}T12:00:00`);

  return date.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function formatGameTime(timestamp: number) {
  const gameDate = new Date(timestamp * 1000);

  return gameDate.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

type GameStatusType =
  | 'upcoming'
  | 'live'
  | 'final'
  | 'interrupted'
  | 'unknown';

type GameStatus = {
  label: string;
  type: GameStatusType;
};

function getGameStatus(game: Game): GameStatus {
  const short = game.status_short?.trim().toUpperCase() ?? '';
  const long = game.status?.trim().toLowerCase() ?? '';

  // Upcoming games
  if (short === 'NS' || long === 'not started') {
    return {
      label: formatGameTime(game.timestamp),
      type: 'upcoming',
    };
  }

  // Completed games
  if (short === 'AOT' || long === 'after over time') {
    return { label: 'FINAL/OT', type: 'final' };
  }

  if (short === 'AP' || long === 'after penalties') {
    return { label: 'FINAL/SO', type: 'final' };
  }

  if (
    ['FT', 'FINAL'].includes(short) ||
    ['finished', 'game finished'].includes(long)
  ) {
    return { label: 'FINAL', type: 'final' };
  }

  // Exceptional statuses
  if (short === 'PST' || long.includes('postponed')) {
    return { label: 'POSTPONED', type: 'interrupted' };
  }

  if (short === 'CANC' || long.includes('cancel')) {
    return { label: 'CANCELED', type: 'interrupted' };
  }

  if (short === 'SUSP' || long.includes('suspend')) {
    return { label: 'SUSPENDED', type: 'interrupted' };
  }

  if (long.includes('rain delay')) {
    return { label: 'RAIN DELAY', type: 'interrupted' };
  }

  if (long.includes('delay')) {
    return { label: 'DELAYED', type: 'interrupted' };
  }

  if (short === 'INTR' || long.includes('interrupt')) {
    return { label: 'INTERRUPTED', type: 'interrupted' };
  }

  if (short === 'ABD' || long.includes('abandon')) {
    return { label: 'ABANDONED', type: 'interrupted' };
  }

  // Hockey periods
  if (short === 'P1' || long === '1st period') {
    return { label: '1st', type: 'live' };
  }

  if (short === 'P2' || long === '2nd period') {
    return { label: '2nd', type: 'live' };
  }

  if (short === 'P3' || long === '3rd period') {
    return { label: '3rd', type: 'live' };
  }

  // Football and basketball quarters
  if (short === 'Q1' || long === 'quarter 1' || long === '1st quarter') {
    return { label: 'Q1', type: 'live' };
  }

  if (short === 'Q2' || long === 'quarter 2' || long === '2nd quarter') {
    return { label: 'Q2', type: 'live' };
  }

  if (short === 'Q3' || long === 'quarter 3' || long === '3rd quarter') {
    return { label: 'Q3', type: 'live' };
  }

  if (short === 'Q4' || long === 'quarter 4' || long === '4th quarter') {
    return { label: 'Q4', type: 'live' };
  }

  // Live overtime
  if (short === 'OT' || long === 'overtime' || long === 'over time') {
    return { label: 'OT', type: 'live' };
  }

  // Live shootout
  if (short === 'SO' || long === 'shootout') {
    return { label: 'SO', type: 'live' };
  }

  // Halftime
  if (short === 'HT' || long === 'halftime' || long === 'half time') {
    return { label: 'HALF', type: 'live' };
  }

  // Hockey intermission
  if (short === 'BT' || long === 'intermission') {
    return { label: 'INT', type: 'live' };
  }

  // Other recognized live statuses
  if (
    ['LIVE', 'IN'].includes(short) ||
    [
      'quarter', 'period', 'inning', 'halftime',
      'half time', 'intermission', 'overtime',
      'over time', 'shootout', 'in progress',
    ].some(word => long.includes(word))
  ) {
    return { label: game.status, type: 'live' };
  }

  // Unrecognized statuses
  return { label: game.status, type: 'unknown' };
}

function formatDateForApi(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function isGameOnSelectedDate(
  game: Game,
  selectedDate: string
): boolean {
  const gameDate = new Date(game.timestamp * 1000);

  return formatDateForApi(gameDate) === selectedDate;
}

function isToday(dateString: string) {
  return dateString === formatDateForApi(new Date());
}

type GameSectionProps = {
  title: string;
  games: Game[];
  emptyMessage: string;
  error?: string;
};

function LiveDot() {
  const scale = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => { });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.5,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();

    return () => {
      pulse.stop();
      scale.setValue(1);
    };
  }, [scale, reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.liveDot,
        { transform: [{ scale }] },
      ]}
    />
  );
}

function GameSection({
  title,
  games,
  emptyMessage,
  error,
}: GameSectionProps) {
  const router = useRouter();
  return (
    <View style={styles.gameSection}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : games.length === 0 ? (
        <Text style={styles.noGames}>{emptyMessage}</Text>
      ) : (
        <View style={styles.gamesGrid}>
          {games.map((game) => {
            const gameStatus = getGameStatus(game);
            const statusType = gameStatus.type;
            const isFinal = statusType === 'final';

            const homeScore = Number(game.home_score);
            const awayScore = Number(game.away_score);

            const hasScores =
              game.home_score != null &&
              game.away_score != null &&
              Number.isFinite(homeScore) &&
              Number.isFinite(awayScore);

            const homeWon = isFinal && hasScores && homeScore > awayScore;
            const awayWon = isFinal && hasScores && awayScore > homeScore;

            return (
              <Pressable
                key={game.id}
                style={styles.gameCard}
                onPress={() =>
                  router.push({
                    pathname: '/game/[sport]/[id]',
                    params: {
                      sport: title.split(' ')[0].toLowerCase(),
                      id: String(game.id),
                    },
                  })
                }
              >
                <View style={styles.statusRow}>
                  {statusType === 'live' && <LiveDot />}

                  <Text
                    style={[
                      styles.status,
                      statusType === 'live' && styles.statusLive,
                      statusType === 'final' && styles.statusFinal,
                      statusType === 'upcoming' && styles.statusUpcoming,
                      statusType === 'interrupted' && styles.statusInterrupted,
                    ]}
                  >
                    {gameStatus.label}
                  </Text>
                </View>

                <View style={styles.teamRow}>
                  <View style={styles.team}>
                    <Image
                      source={{ uri: game.away_logo }}
                      style={styles.logo}
                    />
                    <Text
                      style={[
                        styles.teamName,
                        awayWon && styles.winnerText,
                        homeWon && styles.loserText,
                      ]}
                    >
                      {game.away_team}
                    </Text>
                  </View>

                  <Text style={styles.score}>
                    {game.away_score ?? '-'}
                  </Text>
                </View>

                <View style={styles.teamRow}>
                  <View style={styles.team}>
                    <Image
                      source={{ uri: game.home_logo }}
                      style={styles.logo}
                    />
                    <Text
                      style={[
                        styles.teamName,
                        homeWon && styles.winnerText,
                        awayWon && styles.loserText,
                      ]}
                    >
                      {game.home_team}
                    </Text>
                  </View>

                  <Text style={styles.score}>
                    {game.home_score ?? '-'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function HomeScreen() {
  const [selectedSport, setSelectedSport] = useState('ALL');
  const [baseballGames, setBaseballGames] = useState<Game[]>([]);
  const [footballGames, setFootballGames] = useState<Game[]>([]);
  const [hockeyGames, setHockeyGames] = useState<Game[]>([]);
  const [basketballGames, setBasketballGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [baseballError, setBaseballError] = useState('');
  const [footballError, setFootballError] = useState('');
  const [hockeyError, setHockeyError] = useState('');
  const [basketballError, setBasketballError] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    formatDateForApi(new Date())
  );

  function changeDate(days: number) {
    const date = new Date(`${selectedDate}T12:00:00`);

    date.setDate(date.getDate() + days);

    setSelectedDate(formatDateForApi(date));
  }

  function goToToday() {
    setSelectedDate(formatDateForApi(new Date()));
  }

  useEffect(() => {
    let cancelled = false;
    let isLoadingGames = false;

    async function fetchGames(
      endpoint: string,
      gameDate: string = selectedDate
    ): Promise<Game[]> {
      const response = await fetch(
        `http://127.0.0.1:8000${endpoint}?game_date=${gameDate}`
      );

      if (!response.ok) {
        throw new Error(`Could not load ${endpoint}`);
      }

      const data = await response.json();
      return data.games;
    }

    async function fetchGamesForLocalDate(
      endpoint: string
    ): Promise<Game[]> {
      // Start with the date selected by the user
      const nextDate = new Date(`${selectedDate}T12:00:00`);
      nextDate.setDate(nextDate.getDate() + 1);

      const nextDateString = formatDateForApi(nextDate);

      // Fetch both API dates
      const [todayGames, nextDayGames] = await Promise.all([
        fetchGames(endpoint, selectedDate),
        fetchGames(endpoint, nextDateString),
      ]);

      // Combine the games
      const combinedGames = [...todayGames, ...nextDayGames];

      // Remove duplicate games
      const uniqueGames = Array.from(
        new Map(combinedGames.map((game) => [game.id, game])).values()
      );

      // Keep only games on the selected local date
      return uniqueGames
        .filter((game) => isGameOnSelectedDate(game, selectedDate))
        .sort((a, b) => a.timestamp - b.timestamp);
    }



    async function loadGames() {
      if (isLoadingGames) {
        return;
      }

      isLoadingGames = true;

      const results = await Promise.allSettled([
        fetchGamesForLocalDate('/games/baseball'),
        fetchGamesForLocalDate('/games/football'),
        fetchGamesForLocalDate('/games/hockey'),
        fetchGamesForLocalDate('/games/basketball'),
      ]);

      if (cancelled) {
        return;
      }

      const [baseball, football, hockey, basketball] = results;

      if (baseball.status === 'fulfilled') {
        setBaseballGames(baseball.value);
        setBaseballError('');
      } else {
        setBaseballGames([]);
        setBaseballError('Could not load MLB games.');
      }

      if (football.status === 'fulfilled') {
        setFootballGames(football.value);
        setFootballError('');
      } else {
        setFootballGames([]);
        setFootballError('Could not load NFL games.');
      }

      if (hockey.status === 'fulfilled') {
        setHockeyGames(hockey.value);
        setHockeyError('');
      } else {
        setHockeyGames([]);
        setHockeyError('Could not load NHL games.');
      }

      if (basketball.status === 'fulfilled') {
        setBasketballGames(basketball.value);
        setBasketballError('');
      } else {
        setBasketballGames([]);
        setBasketballError('Could not load NBA games.');
      }

      setLoading(false);
      isLoadingGames = false;
    }


    loadGames();

    let refreshTimer: ReturnType<typeof setInterval> | undefined;

    if (isToday(selectedDate)) {
      refreshTimer = setInterval(() => {
        loadGames();
      }, REFRESH_INTERVAL);
    }

    return () => {
      cancelled = true;

      if (refreshTimer !== undefined) {
        clearInterval(refreshTimer);
      }
    };
  }, [selectedDate]);


  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading games...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>SportsDaily</Text>
        <Text style={styles.subtitle}>Scores, schedules, and more</Text>
      </View>

      <View style={styles.sportNavigation}>
        {['ALL', 'MLB', 'NFL', 'NHL', 'NBA'].map((sport) => (
          <Pressable
            key={sport}
            onPress={() => setSelectedSport(sport)}
            style={[
              styles.sportButton,
              selectedSport === sport && styles.sportButtonActive,
            ]}
          >
            <Text
              style={[
                styles.sportButtonText,
                selectedSport === sport && styles.sportButtonTextActive,
              ]}
            >
              {sport === 'ALL' ? 'All Sports' : sport}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.dateNavigation}>
        <Pressable
          style={styles.dateButton}
          onPress={() => changeDate(-1)}
        >
          <Text style={styles.dateButtonText}>←</Text>
        </Pressable>

        <Text style={styles.selectedDate}>
          {formatSelectedDate(selectedDate)}
        </Text>

        <Pressable
          style={styles.dateButton}
          onPress={() => changeDate(1)}
        >
          <Text style={styles.dateButtonText}>→</Text>
        </Pressable>
      </View>

      <View style={styles.todayContainer}>
        <Pressable
          style={styles.todayButton}
          onPress={goToToday}
        >
          <Text style={styles.todayButtonText}>TODAY</Text>
        </Pressable>
      </View>

      <Text style={styles.mainSectionTitle}>
        Game Scores & Upcoming Games
      </Text>

      {(selectedSport === 'ALL' || selectedSport === 'MLB') && (
        <GameSection
          title="MLB Games"
          games={baseballGames}
          emptyMessage="No MLB games."
          error={baseballError}
        />
      )}

      {(selectedSport === 'ALL' || selectedSport === 'NFL') && (
        <GameSection
          title="NFL Games"
          games={footballGames}
          emptyMessage="No NFL games."
          error={footballError}
        />
      )}

      {(selectedSport === 'ALL' || selectedSport === 'NHL') && (
        <GameSection
          title="NHL Games"
          games={hockeyGames}
          emptyMessage="No NHL games."
          error={hockeyError}
        />
      )}

      {(selectedSport === 'ALL' || selectedSport === 'NBA') && (
        <GameSection
          title="NBA Games"
          games={basketballGames}
          emptyMessage="No NBA games."
          error={basketballError}
        />
      )}

      <View style={styles.dailyChallenge}>
        <Text style={styles.dailyChallengeTitle}>
          SportsDaily Daily Challenge
        </Text>

        <Text style={styles.dailyChallengeDescription}>
          A new sports challenge every day. Coming soon!
        </Text>
      </View>

      <View style={styles.featuresRow}>
        <View style={styles.featureCard}>
          <Text style={styles.featureTitle}>
            Players of the Day
          </Text>

          <Text style={styles.featureDescription}>
            Discover the day's top-performing athletes.
            Coming soon!
          </Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureTitle}>
            Plays of the Day
          </Text>

          <Text style={styles.featureDescription}>
            Watch the day's best sports highlights.
            Coming soon!
          </Text>
        </View>
      </View>

      <View style={styles.newsSection}>
        <Text style={styles.newsTitle}>
          News & Fact of the Day
        </Text>

        <Text style={styles.newsDescription}>
          Catch up on the latest sports stories and discover
          something interesting from the world of sports.
          Coming soon!
        </Text>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    backgroundColor: '#f5f5f5',
    minHeight: '100%',
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    marginTop: 12,
  },

  errorText: {
    fontSize: 18,
  },

  title: {
    fontSize: 38,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#FFFFFF',
  },

  sectionTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 16,
  },

  mainSectionTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 24,
  },

  gameCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 12,
    marginBottom: 14,

    borderWidth: 1,
    borderColor: '#E2E8F0',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,

    flexGrow: 1,
    flexBasis: 320,
    minWidth: 0,
  },

  status: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#64748B',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#991B1B',
  },
  statusLive: {
    color: '#991B1B',
  },
  statusFinal: {
    color: '#334155',
  },
  statusUpcoming: {
    color: '#64748B',
    fontWeight: '500',
  },
  statusInterrupted: {
    color: '#B45309',
  },

  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    gap: 12,
  },

  team: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },

  logo: {
    width: 36,
    height: 36,
    resizeMode: 'contain',
  },

  teamName: {
    fontSize: 18,
    flexShrink: 1,
    minWidth: 0,
  },

  score: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#111827',
    minWidth: 36,
    textAlign: 'right',
    flexShrink: 0,
  },

  noGames: {
    fontSize: 18,
    marginBottom: 24,
  },

  dateNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    gap: 20,
  },

  dateButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'white',
    borderRadius: 8,
  },

  dateButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
  },

  selectedDate: {
    fontSize: 18,
    fontWeight: 'bold',
    minWidth: 180,
    textAlign: 'center',
  },

  header: {
    alignItems: 'center',
    backgroundColor: '#17263E',
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 24,
  },

  subtitle: {
    fontSize: 16,
    color: '#CBD5E1',
    marginTop: 6,
  },

  sportNavigation: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 24,
  },

  sportButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    backgroundColor: '#E5E7EB',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },

  sportButtonActive: {
    backgroundColor: '#991B1B',
    borderColor: '#991B1B',
  },

  sportButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },

  sportButtonTextActive: {
    color: '#FFFFFF',
  },

  gameSection: {
    marginBottom: 24,
  },

  gamesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  dailyChallenge: {
    backgroundColor: '#17263E',
    borderRadius: 12,
    padding: 24,
    marginTop: 16,
    marginBottom: 24,
    alignItems: 'center',
  },

  dailyChallengeTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 12,
  },

  dailyChallengeDescription: {
    fontSize: 16,
    color: '#CBD5E1',
    textAlign: 'center',
  },

  featuresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
  },

  featureCard: {
    flexGrow: 1,
    flexBasis: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    minWidth: 0,
  },

  featureTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
  },

  featureDescription: {
    fontSize: 16,
    color: '#64748B',
  },

  newsSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    marginBottom: 24,
  },

  newsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
  },

  newsDescription: {
    fontSize: 16,
    color: '#64748B',
  },

  todayContainer: {
    alignItems: 'center',
    marginTop: 0,
    marginBottom: 32,
  },

  todayButton: {
    backgroundColor: '#991B1B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },

  todayButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  winnerText: {
    color: '#111827',
    fontWeight: 'bold',
  },

  loserText: {
    color: '#64748B',
    fontWeight: '500',
  },
});