import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    StyleSheet,
    Text,
    View,
    Pressable,
    ScrollView,
} from 'react-native';

type HockeyPeriods = {
    first: string | null;
    second: string | null;
    third: string | null;
    overtime: string | null;
    penalties: string | null;
};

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
    home_team_id: number;
    away_team_id: number;
    periods: HockeyPeriods | null;
    has_events: boolean;
};

type GameTab = 'Overview' | 'Box Score' | 'Play-by-Play';

const GAME_TABS: GameTab[] = [
    'Overview',
    'Box Score',
    'Play-by-Play',
];

function parsePeriodScore(period: string | null | undefined) {
    if (!period || !/^\d+-\d+$/.test(period)) {
        return {
            home: null,
            away: null,
        };
    }

    const [home, away] = period.split('-').map(Number);

    return {
        home,
        away,
    };
}

export default function GameDetailScreen() {
    const router = useRouter();
    const { sport, id } = useLocalSearchParams<{
        sport: string;
        id: string;
    }>();

    const [game, setGame] = useState<Game | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<GameTab>('Overview');
    const [scrollY, setScrollY] = useState(0);
    const [scoreboardBottom, setScoreboardBottom] = useState(0);

    const isCollapsed =
        scoreboardBottom > 0 &&
        scrollY >= scoreboardBottom + 24;

    useEffect(() => {
        let cancelled = false;

        async function loadGame() {
            setLoading(true);
            setError(null);
            setGame(null);

            try {
                if (sport !== 'nhl') {
                    throw new Error('Game details are not available for this sport yet.');
                }

                const response = await fetch(
                    `http://127.0.0.1:8000/games/hockey/${id}`
                );

                if (!response.ok) {
                    throw new Error('Could not retrieve game details.');
                }

                const data = await response.json();

                if (!cancelled) {
                    setGame(data);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error ? err.message : 'Something went wrong.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

                loadGame();

        return () => {
            cancelled = true;
        };

    }, [sport, id]);

    const periodColumns = [
        { label: '1st', score: game?.periods?.first },
        { label: '2nd', score: game?.periods?.second },
        { label: '3rd', score: game?.periods?.third },
    ];

    if (game?.periods?.overtime != null) {
        periodColumns.push({
            label: 'OT',
            score: game.periods.overtime,
        });
    }

    if (game?.periods?.penalties != null) {
        periodColumns.push({
            label: 'SO',
            score: game.periods.penalties,
        });
    }

    return (
        <View style={styles.screen}>
            <View style={styles.header}>
                <Pressable
                    style={styles.backButton}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    onPress={() => {
                        if (router.canGoBack()) {
                            router.back();
                        } else {
                            router.replace('/');
                        }
                    }}
                >
                    <Text style={styles.backArrow}>←</Text>
                </Pressable>

                {isCollapsed && game ? (
                    <View style={styles.compactScoreboard}>
                        <Text style={styles.compactTeam}>
                            {game.away_team}
                        </Text>

                        <Text style={styles.compactScore}>
                            {game.away_score ?? '–'}
                            {' – '}
                            {game.home_score ?? '–'}
                        </Text>

                        <Text style={styles.compactTeam}>
                            {game.home_team}
                        </Text>
                    </View>
                ) : (
                    <>
                        <Text style={styles.headerTitle}>SportsDaily</Text>

                        <Text style={styles.headerSport}>
                            {sport?.toUpperCase()}
                        </Text>
                    </>
                )}
            </View>

            <ScrollView
                style={styles.scrollContainer}
                contentContainerStyle={styles.container}
                stickyHeaderIndices={game ? [1] : []}
                scrollEventThrottle={16}
                onScroll={(event) => {
                    setScrollY(event.nativeEvent.contentOffset.y);
                }}
            >
                <View>


                    {loading && <ActivityIndicator size="large" />}

                    {error && <Text style={styles.error}>{error}</Text>}

                    {game && (
                        <View
                            style={styles.scoreboard}
                            onLayout={(event) => {
                                const { y, height } = event.nativeEvent.layout;
                                setScoreboardBottom(y + height);
                            }}
                        >
                            {/* Game date */}
                            <Text style={styles.gameDate}>
                                {new Date(game.timestamp * 1000).toLocaleDateString(
                                    'en-US',
                                    {
                                        weekday: 'long',
                                        month: 'long',
                                        day: 'numeric',
                                    }
                                )}
                            </Text>

                            {/* Game status */}
                            <Text style={styles.gameStatus}>
                                {game.status_short === 'NS'
                                    ? new Date(game.timestamp * 1000).toLocaleTimeString(
                                        'en-US',
                                        {
                                            hour: 'numeric',
                                            minute: '2-digit',
                                        }
                                    )
                                    : game.status}
                            </Text>

                            <View style={styles.matchup}>

                                {/* Away team */}
                                <View style={styles.teamColumn}>
                                    <Image
                                        source={{ uri: game.away_logo }}
                                        style={styles.teamLogo}
                                        resizeMode="contain"
                                    />

                                    <Text style={styles.teamName}>
                                        {game.away_team}
                                    </Text>

                                    <Text style={styles.teamLabel}>AWAY</Text>
                                </View>

                                {/* Score */}
                                <View style={styles.scoreColumn}>
                                    <Text style={styles.score}>
                                        {game.away_score ?? '–'}
                                        {' : '}
                                        {game.home_score ?? '–'}
                                    </Text>
                                </View>

                                {/* Home team */}
                                <View style={styles.teamColumn}>
                                    <Image
                                        source={{ uri: game.home_logo }}
                                        style={styles.teamLogo}
                                        resizeMode="contain"
                                    />

                                    <Text style={styles.teamName}>
                                        {game.home_team}
                                    </Text>

                                    <Text style={styles.teamLabel}>HOME</Text>
                                </View>
                            </View>
                        </View>
                    )}

                </View>
                {game && (
                    <View style={styles.tabsContainer}>
                        {GAME_TABS.map((tab) => (
                            <Pressable
                                key={tab}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: activeTab === tab }}
                                style={[
                                    styles.tabButton,
                                    activeTab === tab && styles.tabButtonActive,
                                ]}
                                onPress={() => setActiveTab(tab)}
                            >
                                <Text
                                    style={[
                                        styles.tabText,
                                        activeTab === tab && styles.tabTextActive,
                                    ]}
                                >
                                    {tab}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                )}
                {game && (
                    <View style={styles.tabContent}>

                        {activeTab === 'Overview' && (
                            <>
                                <Text style={styles.sectionTitle}>
                                    Scoring Summary
                                </Text>

                                <View style={styles.scoringTable}>

                                    {/* Column headings */}
                                    <View style={styles.scoringRow}>
                                        <Text style={styles.scoringTeamHeader}>
                                            Team
                                        </Text>

                                        {periodColumns.map((period) => (
                                            <Text
                                                key={period.label}
                                                style={styles.scoringColumnHeader}
                                            >
                                                {period.label}
                                            </Text>
                                        ))}

                                        <Text style={styles.scoringColumnHeader}>
                                            Total
                                        </Text>
                                    </View>

                                    {/* Away team */}
                                    <View style={styles.scoringRow}>
                                        <View style={styles.scoringTeam}>
                                            <Image
                                                source={{ uri: game.away_logo }}
                                                style={styles.scoringLogo}
                                                resizeMode="contain"
                                            />

                                            <Text style={styles.scoringTeamName}>
                                                {game.away_team}
                                            </Text>
                                        </View>

                                        {periodColumns.map((period) => (
                                            <Text
                                                key={period.label}
                                                style={styles.scoringValue}
                                            >
                                                {parsePeriodScore(period.score).away ?? '–'}
                                            </Text>
                                        ))}

                                        <Text style={styles.scoringTotal}>
                                            {game.away_score ?? '–'}
                                        </Text>
                                    </View>

                                    {/* Home team */}
                                    <View style={styles.scoringRow}>
                                        <View style={styles.scoringTeam}>
                                            <Image
                                                source={{ uri: game.home_logo }}
                                                style={styles.scoringLogo}
                                                resizeMode="contain"
                                            />

                                            <Text style={styles.scoringTeamName}>
                                                {game.home_team}
                                            </Text>
                                        </View>

                                        {periodColumns.map((period) => (
                                            <Text
                                                key={period.label}
                                                style={styles.scoringValue}
                                            >
                                                {parsePeriodScore(period.score).home ?? '–'}
                                            </Text>
                                        ))}

                                        <Text style={styles.scoringTotal}>
                                            {game.home_score ?? '–'}
                                        </Text>
                                    </View>

                                </View>
                            </>
                        )}

                        {activeTab === 'Box Score' && (
                            <>
                                <Text style={styles.sectionTitle}>Box Score</Text>

                                <Text style={styles.placeholderText}>
                                    Individual player statistics will appear here.
                                </Text>
                            </>
                        )}

                        {activeTab === 'Play-by-Play' && (
                            <>
                                <Text style={styles.sectionTitle}>Play-by-Play</Text>

                                <Text style={styles.placeholderText}>
                                    Game events and play-by-play information will appear here.
                                </Text>
                            </>
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    scrollContainer: {
        flex: 1,
        backgroundColor: '#F5F5F5',
    },

    container: {
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingTop: 24,
        paddingBottom: 24,
    },

    error: {
        fontSize: 16,
        color: '#991B1B',
    },

    scoreboard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        padding: 24,
        width: '100%',
        maxWidth: 1000,
        alignSelf: 'center',
    },

    gameDate: {
        fontSize: 14,
        color: '#64748B',
        textAlign: 'center',
        marginBottom: 8,
    },

    gameStatus: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#334155',
        textAlign: 'center',
        marginBottom: 24,
    },

    matchup: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },

    teamColumn: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
    },

    teamLogo: {
        width: '100%',
        maxWidth: 100,
        height: 100,
        marginBottom: 12,
    },

    teamName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#17263E',
        textAlign: 'center',
    },

    teamLabel: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 6,
    },

    scoreColumn: {
        flex: 1,
        alignItems: 'center',
    },

    score: {
        fontSize: 36,
        fontWeight: 'bold',
        color: '#17263E',
        textAlign: 'center',
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#17263E',
        paddingHorizontal: 20,
        paddingVertical: 16,
        minHeight: 72,
    },

    backButton: {
        marginRight: 16,
        padding: 4,
    },

    backArrow: {
        fontSize: 26,
        color: '#FFFFFF',
    },

    headerTitle: {
        flex: 1,
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
    },

    headerSport: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#FFFFFF',
    },

    tabsContainer: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginTop: 16,
        width: '100%',
        maxWidth: 1000,
        alignSelf: 'center',
        overflow: 'hidden',
    },

    tabButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        paddingHorizontal: 4,
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
    },

    tabButtonActive: {
        borderBottomColor: '#991B1B',
    },

    tabText: {
        fontSize: 15,
        fontWeight: '500',
        color: '#64748B',
        textAlign: 'center',
    },

    tabTextActive: {
        color: '#991B1B',
        fontWeight: 'bold',
    },

    tabContent: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        padding: 24,
        marginTop: 16,
        width: '100%',
        maxWidth: 1000,
        alignSelf: 'center',
    },

    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#17263E',
        marginBottom: 12,
    },

    placeholderText: {
        fontSize: 15,
        color: '#64748B',
    },

    compactScoreboard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
    },

    compactTeam: {
        flex: 1,
        fontSize: 14,
        fontWeight: 'bold',
        color: '#FFFFFF',
        textAlign: 'center',
    },

    compactScore: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#FFFFFF',
    },

    screen: {
        flex: 1,
        backgroundColor: '#F5F5F5',
    },

    scoringTable: {
    width: '100%',
    },

    scoringRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
    },

    scoringTeamHeader: {
        flex: 3,
        fontSize: 14,
        fontWeight: 'bold',
        color: '#64748B',
    },

    scoringColumnHeader: {
        flex: 1,
        fontSize: 14,
        fontWeight: 'bold',
        color: '#64748B',
        textAlign: 'center',
    },

    scoringTeam: {
        flex: 3,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },

    scoringLogo: {
        width: 28,
        height: 28,
    },

    scoringTeamName: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        color: '#17263E',
    },

    scoringValue: {
        flex: 1,
        fontSize: 15,
        color: '#334155',
        textAlign: 'center',
    },

    scoringTotal: {
        flex: 1,
        fontSize: 16,
        fontWeight: 'bold',
        color: '#17263E',
        textAlign: 'center',
    },
});