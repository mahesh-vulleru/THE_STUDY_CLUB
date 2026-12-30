import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, Plus, RotateCcw, StickyNote, Target, Timer, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { StudyGoalsProgress, StudyNoteItem } from '../types';

const PRESETS = [
  { label: '25m Focus', mins: 25 },
  { label: '50m Deep', mins: 50 },
  { label: '15m Sprint', mins: 15 },
];

export const FocusTab: React.FC = () => {
  const [goals, setGoals] = useState<StudyGoalsProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dailyInput, setDailyInput] = useState('4');
  const [weeklyInput, setWeeklyInput] = useState('20');
  const [savingGoals, setSavingGoals] = useState(false);

  const [selectedMins, setSelectedMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionLabel, setSessionLabel] = useState('');
  const [logMsg, setLogMsg] = useState<string | null>(null);
  const [notes, setNotes] = useState<StudyNoteItem[]>([]);
  const [noteText, setNoteText] = useState('');

  const loadNotes = useCallback(async () => {
    try {
      setNotes(await studentService.getNotes());
    } catch {
      setNotes([]);
    }
  }, []);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await studentService.createNote(noteText.trim());
    setNoteText('');
    await loadNotes();
  };

  const handleToggleNote = async (id: string) => {
    await studentService.toggleNote(id);
    await loadNotes();
  };

  const handleDeleteNote = async (id: string) => {
    await studentService.deleteNote(id);
    await loadNotes();
  };

  const loadGoals = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await studentService.getGoals();
      setGoals(data);
      setDailyInput(String(data.dailyTargetHours));
      setWeeklyInput(String(data.weeklyTargetHours));
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load study goals.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
    loadNotes();
  }, [loadGoals, loadNotes]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          studentService
            .logPomodoro({
              label: sessionLabel.trim() || 'Focus Session',
              durationMinutes: selectedMins,
            })
            .then((updated) => {
              setGoals(updated);
              setLogMsg(`Logged ${selectedMins}m focus session!`);
            })
            .catch(() => {});
          return selectedMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, selectedMins, sessionLabel]);

  const handleSelectPreset = (mins: number) => {
    setIsRunning(false);
    setSelectedMins(mins);
    setSecondsLeft(mins * 60);
    setLogMsg(null);
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoals(true);
    try {
      const updated = await studentService.updateGoals({
        dailyTargetHours: Number(dailyInput),
        weeklyTargetHours: Number(weeklyInput),
      });
      setGoals(updated);
    } finally {
      setSavingGoals(false);
    }
  };

  const handleManualLog = async () => {
    setLogMsg(null);
    const updated = await studentService.logPomodoro({
      label: sessionLabel.trim() || 'Focus Session',
      durationMinutes: selectedMins,
    });
    setGoals(updated);
    setSessionLabel('');
    setLogMsg(`Logged ${selectedMins}m focus session!`);
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (error || !goals) return <ErrorState message={error || 'Unable to load goals.'} onRetry={loadGoals} />;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const dailyPct = Math.min(100, Math.round((goals.todayHours / Math.max(0.5, goals.dailyTargetHours)) * 100));
  const weeklyPct = Math.min(100, Math.round((goals.weekHours / Math.max(1, goals.weeklyTargetHours)) * 100));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Pomodoro Timer */}
      <Card>
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
            <Timer className="h-5 w-5 text-[#B89550]" /> Pomodoro Timer
          </h3>
          <div className="flex gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.mins}
                type="button"
                onClick={() => handleSelectPreset(p.mins)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  selectedMins === p.mins
                    ? 'bg-[#26382B] text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="my-6 rounded-2xl bg-[#F5F0E6] py-8 text-center">
          <p className="font-mono text-6xl font-bold tracking-wider text-[#17251D]">
            {mm}:{ss}
          </p>
        </div>

        <Input
          placeholder="What are you focusing on? (e.g. Calculus Ch. 4)"
          value={sessionLabel}
          onChange={(e) => setSessionLabel(e.target.value)}
          maxLength={100}
        />

        {logMsg && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> {logMsg}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setIsRunning((r) => !r)}>
            {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isRunning ? 'Pause' : 'Start Focus'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(selectedMins * 60);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
          <Button variant="ghost" onClick={handleManualLog}>
            Log {selectedMins}m Now
          </Button>
        </div>
      </Card>

      {/* Goals Progress */}
      <div className="space-y-6">
        <Card>
          <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
            <Target className="h-5 w-5 text-[#B89550]" /> Study Goals
          </h3>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-stone-600">
                <span>Today ({goals.todayHours}h / {goals.dailyTargetHours}h)</span>
                <span>{dailyPct}%</span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-stone-200">
                <div className="h-2.5 rounded-full bg-[#26382B] transition-all" style={{ width: `${dailyPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-stone-600">
                <span>Last 7 Days ({goals.weekHours}h / {goals.weeklyTargetHours}h)</span>
                <span>{weeklyPct}%</span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-stone-200">
                <div className="h-2.5 rounded-full bg-[#B89550] transition-all" style={{ width: `${weeklyPct}%` }} />
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveGoals} className="mt-5 grid grid-cols-2 gap-3">
            <Input
              label="Daily Goal (hrs)"
              type="number"
              step="0.5"
              min="0.5"
              max="16"
              value={dailyInput}
              onChange={(e) => setDailyInput(e.target.value)}
            />
            <Input
              label="Weekly Goal (hrs)"
              type="number"
              step="1"
              min="1"
              max="100"
              value={weeklyInput}
              onChange={(e) => setWeeklyInput(e.target.value)}
            />
            <div className="col-span-2">
              <Button type="submit" size="sm" isLoading={savingGoals}>
                Save Goals
              </Button>
            </div>
          </form>
        </Card>

        {goals.recentSessions.length > 0 && (
          <Card>
            <h4 className="font-serif text-lg font-bold text-[#17251D]">Recent Focus Sessions</h4>
            <ul className="mt-3 divide-y divide-stone-100 text-sm">
              {goals.recentSessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <span className="font-medium text-[#17251D]">{s.label}</span>
                  <Badge variant="forest">{s.durationMinutes}m</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* Quick Study Notes / Checklist */}
        <Card>
          <h4 className="flex items-center gap-2 font-serif text-lg font-bold text-[#17251D]">
            <StickyNote className="h-4 w-4 text-[#B89550]" /> Quick Study Notes
          </h4>
          <form onSubmit={handleAddNote} className="mt-3 flex gap-2">
            <input
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add a quick task or note..."
              maxLength={200}
              className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            />
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" /> Add
            </Button>
          </form>
          {notes.length > 0 && (
            <ul className="mt-3 divide-y divide-stone-100 text-sm">
              {notes.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-2 py-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={n.isDone}
                      onChange={() => handleToggleNote(n.id)}
                      className="h-4 w-4 rounded accent-[#26382B]"
                    />
                    <span className={n.isDone ? 'text-stone-400 line-through' : 'text-[#17251D]'}>
                      {n.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(n.id)}
                    className="text-stone-400 hover:text-red-600 cursor-pointer"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};
