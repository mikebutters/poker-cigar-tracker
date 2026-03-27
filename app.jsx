import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Trophy, PlusCircle, RotateCcw, Star } from "lucide-react";

const MAX_POINTS = 5;

function blankPlayer(name) {
  return {
    id: crypto.randomUUID(),
    name,
    cigarsWon: 0,
    cigarsOwedByOthers: 0,
    points: 0,
    tournamentWins: 0,
    highestHands: 0,
  };
}

function totalCigarsOwedTo(player, games) {
  return games.reduce((sum, game) => {
    let total = sum;
    if (game.winnerId === player.id) total += game.eliminatedCount;
    if (game.sideGameWinnerId === player.id) total += game.sideGameCigars || 0;
    return total;
  }, 0);
}

function totalCigarsOwedBy(player, games) {
  return games.reduce((sum, game) => {
    let total = sum;
    if (game.winnerId !== player.id && game.participantIds.includes(player.id)) total += 1;
    if (game.sideGameWinnerId && game.sideGameWinnerId !== player.id && game.sideGameEligibleIds.includes(player.id)) {
      total += 1;
    }
    return total;
  }, 0);
}

export default function PokerCigarTracker() {
  const [players, setPlayers] = useState([
    blankPlayer("Mike"),
    blankPlayer("Player 2"),
    blankPlayer("Player 3"),
    blankPlayer("Player 4"),
  ]);
  const [newPlayer, setNewPlayer] = useState("");
  const [games, setGames] = useState([]);
  const [winnerId, setWinnerId] = useState("");
  const [highestHandId, setHighestHandId] = useState("");
  const [participants, setParticipants] = useState(() => new Set());
  const [notes, setNotes] = useState("");

  const activePlayers = players;

  const standings = useMemo(() => {
    return players
      .map((p) => ({
        ...p,
        cigarsToReceive: totalCigarsOwedTo(p, games),
        cigarsTheyOwe: totalCigarsOwedBy(p, games),
        netCigars: totalCigarsOwedTo(p, games) - totalCigarsOwedBy(p, games),
      }))
      .sort((a, b) => b.netCigars - a.netCigars || b.points - a.points || a.name.localeCompare(b.name));
  }, [players, games]);

  const toggleParticipant = (id) => {
    setParticipants((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addPlayer = () => {
    const name = newPlayer.trim();
    if (!name) return;
    setPlayers((prev) => [...prev, blankPlayer(name)]);
    setNewPlayer("");
  };

  const removePlayer = (id) => {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
    setParticipants((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (winnerId === id) setWinnerId("");
    if (highestHandId === id) setHighestHandId("");
  };

  const resetSideGameOnly = () => {
    setPlayers((prev) => prev.map((p) => ({ ...p, points: 0, highestHands: 0 })));
    setGames((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        type: "side_reset",
        label: "Manual side-game reset",
        participantIds: [],
        sideGameEligibleIds: [],
        eliminatedCount: 0,
        sideGameCigars: 0,
      },
    ]);
  };

  const resetEverything = () => {
    setGames([]);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        cigarsWon: 0,
        cigarsOwedByOthers: 0,
        points: 0,
        tournamentWins: 0,
        highestHands: 0,
      }))
    );
    setWinnerId("");
    setHighestHandId("");
    setParticipants(new Set());
    setNotes("");
  };

  const recordGame = () => {
    const participantIds = Array.from(participants);
    if (!winnerId || !highestHandId || participantIds.length < 2) return;
    if (!participantIds.includes(winnerId) || !participantIds.includes(highestHandId)) return;

    const eliminatedCount = participantIds.length - 1;

    let sideGameWinnerId = null;
    let sideGameCigars = 0;
    let sideGameEligibleIds = [];

    const updatedPlayers = players.map((p) => {
      const updated = { ...p };

      if (p.id === winnerId) {
        updated.tournamentWins += 1;
        updated.cigarsWon += eliminatedCount;
      }

      if (p.id === highestHandId) {
        updated.points += 1;
        updated.highestHands += 1;
      }

      return updated;
    });

    const pointWinner = updatedPlayers.find((p) => p.id === highestHandId);
    if (pointWinner && pointWinner.points >= MAX_POINTS) {
      sideGameWinnerId = pointWinner.id;
      sideGameEligibleIds = [...participantIds];
      sideGameCigars = participantIds.filter((id) => id !== pointWinner.id).length;

      for (const player of updatedPlayers) {
        if (participantIds.includes(player.id)) {
          if (player.id === pointWinner.id) {
            player.cigarsWon += sideGameCigars;
          }
        }
        player.points = 0;
        player.highestHands = 0;
      }
    }

    const winner = players.find((p) => p.id === winnerId)?.name || "Winner";
    const highest = players.find((p) => p.id === highestHandId)?.name || "Highest Hand";

    const game = {
      id: crypto.randomUUID(),
      participantIds,
      winnerId,
      highestHandId,
      eliminatedCount,
      sideGameWinnerId,
      sideGameCigars,
      sideGameEligibleIds,
      notes,
      label: `Winner: ${winner} • High hand: ${highest}`,
    };

    setPlayers(updatedPlayers);
    setGames((prev) => [game, ...prev]);
    setWinnerId("");
    setHighestHandId("");
    setParticipants(new Set());
    setNotes("");
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto grid max-w-7xl gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Poker Cigar Tracker</h1>
          <p className="mt-2 text-sm text-slate-600">
            Track tournament winners, highest hand points, and the 5-point side game.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="rounded-2xl shadow-sm lg:col-span-1">
            <CardHeader>
              <CardTitle>Players</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={newPlayer}
                  onChange={(e) => setNewPlayer(e.target.value)}
                  placeholder="Add player name"
                  onKeyDown={(e) => e.key === "Enter" && addPlayer()}
                />
                <Button onClick={addPlayer} className="gap-2">
                  <PlusCircle className="h-4 w-4" /> Add
                </Button>
              </div>

              <div className="space-y-2">
                {activePlayers.map((player) => (
                  <div key={player.id} className="flex items-center justify-between rounded-xl border bg-white px-3 py-2">
                    <span className="font-medium">{player.name}</span>
                    <Button variant="ghost" size="icon" onClick={() => removePlayer(player.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle>Record Game</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label className="text-base font-semibold">Who played this game?</Label>
                <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
                  {activePlayers.map((player) => {
                    const selected = participants.has(player.id);
                    return (
                      <Button
                        key={player.id}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        className="justify-start rounded-xl"
                        onClick={() => toggleParticipant(player.id)}
                      >
                        {player.name}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-base font-semibold">Tournament winner</Label>
                  <div className="mt-2 grid gap-2">
                    {Array.from(participants).map((id) => {
                      const player = activePlayers.find((p) => p.id === id);
                      if (!player) return null;
                      return (
                        <Button
                          key={id}
                          type="button"
                          variant={winnerId === id ? "default" : "outline"}
                          className="justify-start rounded-xl"
                          onClick={() => setWinnerId(id)}
                        >
                          <Trophy className="mr-2 h-4 w-4" /> {player.name}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <Label className="text-base font-semibold">Highest hand of the night</Label>
                  <div className="mt-2 grid gap-2">
                    {Array.from(participants).map((id) => {
                      const player = activePlayers.find((p) => p.id === id);
                      if (!player) return null;
                      return (
                        <Button
                          key={id}
                          type="button"
                          variant={highestHandId === id ? "default" : "outline"}
                          className="justify-start rounded-xl"
                          onClick={() => setHighestHandId(id)}
                        >
                          <Star className="mr-2 h-4 w-4" /> {player.name}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="notes" className="text-base font-semibold">Game notes (optional)</Label>
                <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Example: Straight flush on hand 22" className="mt-2" />
              </div>

              <div className="flex flex-wrap gap-3">
                <Button onClick={recordGame} className="rounded-xl px-6">Record Game</Button>
                <Button variant="outline" onClick={resetSideGameOnly} className="rounded-xl gap-2">
                  <RotateCcw className="h-4 w-4" /> Reset Side Game
                </Button>
                <Button variant="outline" onClick={resetEverything} className="rounded-xl">Reset Everything</Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle>Standings</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Tour. Wins</TableHead>
                    <TableHead>High Hands</TableHead>
                    <TableHead>Cigars to Receive</TableHead>
                    <TableHead>Cigars They Owe</TableHead>
                    <TableHead>Net</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {standings.map((player) => (
                    <TableRow key={player.id}>
                      <TableCell className="font-medium">{player.name}</TableCell>
                      <TableCell>
                        <Badge variant={player.points >= 4 ? "default" : "secondary"}>{player.points} / {MAX_POINTS}</Badge>
                      </TableCell>
                      <TableCell>{player.tournamentWins}</TableCell>
                      <TableCell>{player.highestHands}</TableCell>
                      <TableCell>{player.cigarsToReceive}</TableCell>
                      <TableCell>{player.cigarsTheyOwe}</TableCell>
                      <TableCell className="font-semibold">{player.netCigars > 0 ? `+${player.netCigars}` : player.netCigars}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm lg:col-span-1">
            <CardHeader>
              <CardTitle>Rules Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <p>• Every tournament starts evenly. The winner gets <strong>1 cigar</strong> from each eliminated player.</p>
              <p>• The player with the <strong>highest hand of the night</strong> gets <strong>1 point</strong>.</p>
              <p>• At <strong>5 points</strong>, that player wins <strong>1 cigar from every player in that game</strong>, then the side game resets to 0 for everyone.</p>
              <p>• “Cigars to Receive” and “Cigars They Owe” are tracked separately so you can settle up easily.</p>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Recent Games</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {games.length === 0 ? (
              <p className="text-sm text-slate-500">No games recorded yet.</p>
            ) : (
              games.map((game, index) => (
                <div key={game.id} className="rounded-2xl border bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">Game {games.length - index}</Badge>
                    <span className="font-medium">{game.label}</span>
                    {game.sideGameWinnerId && <Badge>5-point cigar awarded</Badge>}
                  </div>
                  {game.notes ? <p className="mt-2 text-sm text-slate-600">{game.notes}</p> : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
