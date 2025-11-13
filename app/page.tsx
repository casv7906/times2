'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import styles from './page.module.scss';

interface Fact {
  multiplicand: number;
  multiplier: number;
  answer: number;
}

interface FactProgress {
  fact: Fact;
  consecutiveCorrect: number;
  totalCorrect: number;
  totalIncorrect: number;
}

type AnswerStatus = 'pending' | 'correct' | 'incorrect';
type ViewMode = 'init' | 'practice' | 'results' | 'completed';

const STORAGE_KEY = 'times-tables-progress';
const SETTINGS_STORAGE_KEY = 'times-tables-settings';

interface Settings {
  requiredConsecutiveCorrect: number;
  errorPenalty: number;
  enabledTables: number[]; // Tables 1-12 that are enabled
}

export default function Home() {
  const [currentFact, setCurrentFact] = useState<Fact | null>(null);
  const [userAnswer, setUserAnswer] = useState<string>('');
  const [answerStatus, setAnswerStatus] = useState<AnswerStatus>('pending');
  const [correctAnswer, setCorrectAnswer] = useState<number | null>(null);
  const [factProgress, setFactProgress] = useState<Map<string, FactProgress>>(new Map());
  const [timeRemaining, setTimeRemaining] = useState<number>(100); // 0-100 percentage
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [timerExpired, setTimerExpired] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('init');
  const [showSettings, setShowSettings] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [hasProgress, setHasProgress] = useState(false); // Client-side only check
  const [settings, setSettings] = useState<Settings>({
    requiredConsecutiveCorrect: 1,
    errorPenalty: -2,
    enabledTables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], // All tables enabled by default
  });
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const answerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const handleAnswerRef = useRef<((answer: number) => void) | null>(null);
  const isInitialMount = useRef(true);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = false;
      recognitionInstance.interimResults = false;
      recognitionInstance.lang = 'en-US';
      
      recognitionInstance.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript.trim();
        const number = parseInt(transcript.replace(/[^0-9]/g, ''));
        if (!isNaN(number) && handleAnswerRef.current) {
          handleAnswerRef.current(number);
        }
        setIsListening(false);
      };
      
      recognitionInstance.onerror = () => {
        setIsListening(false);
      };
      
      recognitionInstance.onend = () => {
        setIsListening(false);
      };
      
      setRecognition(recognitionInstance);
      recognitionRef.current = recognitionInstance;
    }
  }, []);

  // Parse fact key to get multiplicand and multiplier
  const parseFactKey = useCallback((key: string): { multiplicand: number; multiplier: number } | null => {
    const parts = key.split('x');
    if (parts.length !== 2) return null;
    const multiplicand = parseInt(parts[0]);
    const multiplier = parseInt(parts[1]);
    if (isNaN(multiplicand) || isNaN(multiplier)) return null;
    return { multiplicand, multiplier };
  }, []);

  // Local storage functions - simplified structure
  const saveProgressToStorage = useCallback((progress: Map<string, FactProgress>) => {
    if (typeof window === 'undefined') return;
    // Store only essential data: key -> {consecutiveCorrect, totalCorrect, totalIncorrect}
    const simplified: Record<string, { consecutiveCorrect: number; totalCorrect: number; totalIncorrect: number }> = {};
    progress.forEach((value, key) => {
      simplified[key] = {
        consecutiveCorrect: value.consecutiveCorrect,
        totalCorrect: value.totalCorrect,
        totalIncorrect: value.totalIncorrect,
      };
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(simplified));
  }, []);

  const loadProgressFromStorage = useCallback((): Map<string, FactProgress> => {
    if (typeof window === 'undefined') return new Map();
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return new Map();
      const simplified = JSON.parse(stored) as Record<string, { consecutiveCorrect: number; totalCorrect: number; totalIncorrect: number }>;
      const progressMap = new Map<string, FactProgress>();
      
      Object.entries(simplified).forEach(([key, data]) => {
        const parsed = parseFactKey(key);
        if (parsed) {
          const fact: Fact = {
            multiplicand: parsed.multiplicand,
            multiplier: parsed.multiplier,
            answer: parsed.multiplicand * parsed.multiplier,
          };
          progressMap.set(key, {
            fact,
            consecutiveCorrect: data.consecutiveCorrect,
            totalCorrect: data.totalCorrect,
            totalIncorrect: data.totalIncorrect,
          });
        }
      });
      return progressMap;
    } catch {
      return new Map();
    }
  }, [parseFactKey]);


  // Load settings from storage
  const loadSettingsFromStorage = useCallback((): Settings => {
    if (typeof window === 'undefined') {
      return {
        requiredConsecutiveCorrect: 1,
        errorPenalty: -2,
        enabledTables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      };
    }
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!stored) {
        return {
          requiredConsecutiveCorrect: 1,
          errorPenalty: -2,
          enabledTables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        };
      }
      return JSON.parse(stored) as Settings;
    } catch {
      return {
        requiredConsecutiveCorrect: 1,
        errorPenalty: -2,
        enabledTables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      };
    }
  }, []);

  // Save settings to storage
  const saveSettingsToStorage = useCallback((newSettings: Settings) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
  }, []);

  // Generate all possible facts (filtered by enabled tables)
  // If a table is enabled, include all facts from that table (e.g., table 2 = 2x1, 2x2, ..., 2x12)
  // Can optionally use a specific enabledTables array instead of current settings
  const generateAllFacts = useCallback((enabledTablesOverride?: number[]): Fact[] => {
    const enabledTables = enabledTablesOverride || settings.enabledTables;
    const facts: Fact[] = [];
    for (let i = 1; i <= 12; i++) {
      for (let j = 1; j <= 12; j++) {
        // Include fact if the multiplicand's table is enabled
        // This means if table 2 is enabled, we get 2x1, 2x2, 2x3, ..., 2x12
        if (enabledTables.includes(i)) {
          facts.push({
            multiplicand: i,
            multiplier: j,
            answer: i * j,
          });
        }
      }
    }
    return facts;
  }, [settings.enabledTables]);

  // Get available facts (not yet mastered - required consecutive correct)
  const getAvailableFacts = useCallback((): Fact[] => {
    const allFacts = generateAllFacts();
    return allFacts.filter(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = factProgress.get(key);
      return !progress || progress.consecutiveCorrect < settings.requiredConsecutiveCorrect;
    });
  }, [generateAllFacts, factProgress, settings.requiredConsecutiveCorrect]);

  // Helper function to get available facts with a specific progress map (for use in callbacks)
  const getAvailableFactsWithProgress = useCallback((progressMap: Map<string, FactProgress>, enabledTablesOverride?: number[], requiredConsecutiveOverride?: number): Fact[] => {
    const allFacts = generateAllFacts(enabledTablesOverride);
    const requiredConsecutive = requiredConsecutiveOverride !== undefined ? requiredConsecutiveOverride : settings.requiredConsecutiveCorrect;
    return allFacts.filter(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = progressMap.get(key);
      return !progress || progress.consecutiveCorrect < requiredConsecutive;
    });
  }, [generateAllFacts, settings.requiredConsecutiveCorrect]);

  // Check if all facts are completed
  const checkCompletion = useCallback(() => {
    const allFacts = generateAllFacts();
    const allCompleted = allFacts.every(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = factProgress.get(key);
      return progress && progress.consecutiveCorrect >= settings.requiredConsecutiveCorrect;
    });
    
    if (allCompleted) {
      setViewMode('completed');
    }
  }, [factProgress, generateAllFacts, settings.requiredConsecutiveCorrect]);

  // Helper function to check completion with a specific progress map
  const checkCompletionWithProgress = useCallback((progressMap: Map<string, FactProgress>, enabledTablesOverride?: number[], requiredConsecutiveOverride?: number) => {
    const allFacts = generateAllFacts(enabledTablesOverride);
    const requiredConsecutive = requiredConsecutiveOverride !== undefined ? requiredConsecutiveOverride : settings.requiredConsecutiveCorrect;
    const allCompleted = allFacts.every(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = progressMap.get(key);
      return progress && progress.consecutiveCorrect >= requiredConsecutive;
    });
    
    if (allCompleted) {
      setViewMode('completed');
    }
  }, [generateAllFacts, settings.requiredConsecutiveCorrect]);

  // Generate a random question
  const generateQuestion = useCallback(() => {
    const availableFacts = getAvailableFacts();
    if (availableFacts.length === 0) {
      // Only check completion if we're not in practice mode (might be clearing)
      if (viewMode !== 'practice') {
        setCurrentFact(null);
        checkCompletion();
      }
      return;
    }
    const randomFact = availableFacts[Math.floor(Math.random() * availableFacts.length)];
    setCurrentFact(randomFact);
    setUserAnswer('');
    setAnswerStatus('pending');
    setCorrectAnswer(null);
    setTimerExpired(false);
    setTimeRemaining(100);
    // Only check completion if not in practice mode (to avoid unnecessary checks)
    if (viewMode !== 'practice') {
      checkCompletion();
    }
  }, [getAvailableFacts, checkCompletion, viewMode]);

  // Clear storage (defined after generateQuestion)
  const handleClearClick = useCallback(() => {
    // Pause timer when opening confirmation
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setShowClearConfirm(true);
  }, []);

  const clearStorage = useCallback(() => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
    setFactProgress(new Map());
    setViewMode('practice');
    setCurrentFact(null);
    setUserAnswer('');
    setAnswerStatus('pending');
    setIsPaused(false);
    setShowClearConfirm(false);
    // generateQuestion will be called after state updates
    setTimeout(() => {
      generateQuestion();
    }, 100);
  }, [generateQuestion]);

  // Start timer
  const startTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    let progress = 100;
    const interval = 50; // Update every 50ms for smooth animation
    const decrement = (100 / (30 * 1000 / interval)); // 30 seconds total
    
    timerRef.current = setInterval(() => {
      progress -= decrement;
      if (progress <= 0) {
        progress = 0;
        setTimeRemaining(0);
        setTimerExpired(true);
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
      } else {
        setTimeRemaining(progress);
      }
    }, interval);
  }, []);

  // Handle answer submission
  const handleAnswer = useCallback((answer: number) => {
    if (!currentFact || answerStatus !== 'pending') return;
    
    // Clear any existing timeout
    if (answerTimeoutRef.current) {
      clearTimeout(answerTimeoutRef.current);
    }
    
    // Check if timer expired
    const wasExpired = timerExpired || timeRemaining <= 0;
    
    // Check if answer is correct (for visual feedback)
    const answerIsCorrect = answer === currentFact.answer;
    
    // For progress tracking: mark as incorrect if timer expired, regardless of answer correctness
    const isCorrectForProgress = !wasExpired && answerIsCorrect;
    
    // Update state to show feedback (show correct if answer is correct, even if timer expired)
    setUserAnswer(answer.toString());
    setCorrectAnswer(currentFact.answer);
    setAnswerStatus(answerIsCorrect ? 'correct' : 'incorrect');
    
    // Stop the timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // Update progress (use isCorrectForProgress which accounts for timer expiration)
    const key = `${currentFact.multiplicand}x${currentFact.multiplier}`;
    
    setFactProgress(prev => {
      const newMap = new Map(prev);
      const existing = newMap.get(key);
      const currentConsecutive = existing?.consecutiveCorrect || 0;
      
      if (isCorrectForProgress) {
        // Add 1 for correct answer (and timer didn't expire)
        const newConsecutive = currentConsecutive + 1;
        newMap.set(key, {
          fact: currentFact,
          consecutiveCorrect: newConsecutive,
          totalCorrect: (existing?.totalCorrect || 0) + 1,
          totalIncorrect: existing?.totalIncorrect || 0,
        });
      } else {
        // Add penalty for wrong answer OR expired timer (even if answer was correct)
        const newConsecutive = currentConsecutive + settings.errorPenalty;
        newMap.set(key, {
          fact: currentFact,
          consecutiveCorrect: newConsecutive,
          totalCorrect: existing?.totalCorrect || 0,
          totalIncorrect: (existing?.totalIncorrect || 0) + 1,
        });
      }
      
      // Save to storage
      saveProgressToStorage(newMap);
      return newMap;
    });

    // Wait different times based on correctness (use answerIsCorrect for delay, not progress tracking)
    // Correct: 2 seconds, Incorrect: 5 seconds
    const delay = answerIsCorrect ? 2000 : 5000;
    answerTimeoutRef.current = setTimeout(() => {
      // Use a function that will get the latest state when called
      setFactProgress(prevProgress => {
        // Generate question with the latest progress state
        const availableFacts = getAvailableFactsWithProgress(prevProgress);
        if (availableFacts.length === 0) {
          setCurrentFact(null);
          checkCompletionWithProgress(prevProgress);
          return prevProgress;
        }
        const randomFact = availableFacts[Math.floor(Math.random() * availableFacts.length)];
        setCurrentFact(randomFact);
        setUserAnswer('');
        setAnswerStatus('pending');
        setCorrectAnswer(null);
        setTimerExpired(false);
        setTimeRemaining(100);
        checkCompletionWithProgress(prevProgress);
        return prevProgress;
      });
    }, delay);
  }, [currentFact, answerStatus, timerExpired, timeRemaining, saveProgressToStorage, settings.errorPenalty, getAvailableFactsWithProgress, checkCompletionWithProgress]);

  // Update handleAnswer ref
  useEffect(() => {
    handleAnswerRef.current = handleAnswer;
  }, [handleAnswer]);

  // Handle timer expiration
  useEffect(() => {
    if (timerExpired && answerStatus === 'pending' && currentFact) {
      // Timer expired, treat as failed but wait for answer
      // The user can still submit an answer, but it will be marked as incorrect
    }
  }, [timerExpired, answerStatus, currentFact]);

  // Initialize from storage and check completion (only on mount)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      const loadedSettings = loadSettingsFromStorage();
      setSettings(loadedSettings);
      
      const loadedProgress = loadProgressFromStorage();
      
      // Check if there's any progress in storage
      const progressExists = loadedProgress.size > 0 || (typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEY) !== null);
      setHasProgress(progressExists);
      
      if (!progressExists) {
        // No progress, stay on init page
        setViewMode('init');
        setFactProgress(new Map());
      } else {
        // Has progress, load it and check completion
        setFactProgress(loadedProgress);
        
        // Check if already completed (using loaded settings - pass enabledTables explicitly)
        const allFacts = generateAllFacts(loadedSettings.enabledTables);
        const allCompleted = allFacts.every(fact => {
          const key = `${fact.multiplicand}x${fact.multiplier}`;
          const progress = loadedProgress.get(key);
          return progress && progress.consecutiveCorrect >= loadedSettings.requiredConsecutiveCorrect;
        });
        
        if (allCompleted) {
          setViewMode('completed');
        } else {
          // Show init page with Continue button
          setViewMode('init');
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount

  // Start timer when new question is generated (unless paused)
  useEffect(() => {
    if (currentFact && answerStatus === 'pending' && !isPaused) {
      startTimer();
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [currentFact, answerStatus, startTimer, isPaused]);

  // Handle pause/play
  const togglePause = useCallback(() => {
    setIsPaused(prev => {
      const newPaused = !prev;
      if (newPaused) {
        // Pause: stop timer
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
      } else {
        // Resume: restart timer if there's a current fact
        if (currentFact && answerStatus === 'pending') {
          startTimer();
        }
      }
      return newPaused;
    });
  }, [currentFact, answerStatus, startTimer]);

  // End session - show results
  const handleEndSession = useCallback(() => {
    // Clear any running timers
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (answerTimeoutRef.current) {
      clearTimeout(answerTimeoutRef.current);
      answerTimeoutRef.current = null;
    }
    // Clear current fact and reset state
    setCurrentFact(null);
    setUserAnswer('');
    setAnswerStatus('pending');
    setTimerExpired(false);
    setTimeRemaining(100);
    setIsPaused(false);
    // Show results
    setViewMode('results');
  }, []);

  // Start over from completion or init page
  const handleStartOver = useCallback(() => {
    // Clear storage and reset state - do this synchronously to avoid race conditions
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
    const clearedProgress = new Map<string, FactProgress>();
    
    // Set all state updates together
    setFactProgress(clearedProgress);
    setViewMode('practice'); // Set to practice FIRST
    setCurrentFact(null);
    setUserAnswer('');
    setAnswerStatus('pending');
    setIsPaused(false);
    setShowClearConfirm(false);
    setHasProgress(false);
    
    // Generate new question after state is cleared, using cleared progress directly
    // Use requestAnimationFrame to ensure state updates have been applied
    requestAnimationFrame(() => {
      setTimeout(() => {
        // Use the helper function with cleared progress to avoid closure issues
        const allFacts = generateAllFacts();
        const availableFacts = allFacts.filter(fact => {
          const key = `${fact.multiplicand}x${fact.multiplier}`;
          const progress = clearedProgress.get(key);
          return !progress || progress.consecutiveCorrect < settings.requiredConsecutiveCorrect;
        });
        
        if (availableFacts.length === 0) {
          // Should not happen with cleared progress, but handle it
          console.warn('No available facts after clearing - this should not happen');
          return;
        }
        
        const randomFact = availableFacts[Math.floor(Math.random() * availableFacts.length)];
        setCurrentFact(randomFact);
        setUserAnswer('');
        setAnswerStatus('pending');
        setCorrectAnswer(null);
        setTimerExpired(false);
        setTimeRemaining(100);
      }, 50);
    });
  }, [generateAllFacts, settings.requiredConsecutiveCorrect]);

  // Continue from init page
  const handleContinue = useCallback(() => {
    const loadedSettings = loadSettingsFromStorage();
    const loadedProgress = loadProgressFromStorage();
    
    setFactProgress(loadedProgress);
    
    // Check if already completed
    const allFacts = generateAllFacts(loadedSettings.enabledTables);
    const allCompleted = allFacts.every(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = loadedProgress.get(key);
      return progress && progress.consecutiveCorrect >= loadedSettings.requiredConsecutiveCorrect;
    });
    
    if (allCompleted) {
      setViewMode('completed');
    } else {
      // Generate question using loaded settings directly
      const availableFacts = getAvailableFactsWithProgress(loadedProgress, loadedSettings.enabledTables, loadedSettings.requiredConsecutiveCorrect);
      if (availableFacts.length === 0) {
        setCurrentFact(null);
        checkCompletionWithProgress(loadedProgress, loadedSettings.enabledTables, loadedSettings.requiredConsecutiveCorrect);
      } else {
        const randomFact = availableFacts[Math.floor(Math.random() * availableFacts.length)];
        setCurrentFact(randomFact);
        setUserAnswer('');
        setAnswerStatus('pending');
        setCorrectAnswer(null);
        setTimerExpired(false);
        setTimeRemaining(100);
      }
      setViewMode('practice');
    }
  }, [loadSettingsFromStorage, loadProgressFromStorage, generateAllFacts, getAvailableFactsWithProgress, checkCompletionWithProgress]);

  // Handle settings changes
  const handleSettingsChange = useCallback((newSettings: Settings) => {
    setSettings(newSettings);
    saveSettingsToStorage(newSettings);
    
    // Always generate a new question when settings change
    // This ensures the new settings are applied immediately
    if (currentFact) {
      // Clear any running timers
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (answerTimeoutRef.current) {
        clearTimeout(answerTimeoutRef.current);
        answerTimeoutRef.current = null;
      }
      // Generate new question with updated settings
      generateQuestion();
    }
  }, [currentFact, saveSettingsToStorage, generateQuestion]);

  const handleToggleTable = useCallback((table: number) => {
    const newEnabledTables = settings.enabledTables.includes(table)
      ? settings.enabledTables.filter(t => t !== table)
      : [...settings.enabledTables, table].sort((a, b) => a - b);
    
    handleSettingsChange({
      ...settings,
      enabledTables: newEnabledTables,
    });
  }, [settings, handleSettingsChange]);

  const handleSelectAllTables = useCallback(() => {
    handleSettingsChange({
      ...settings,
      enabledTables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    });
  }, [settings, handleSettingsChange]);

  const handleUnselectAllTables = useCallback(() => {
    handleSettingsChange({
      ...settings,
      enabledTables: [],
    });
  }, [settings, handleSettingsChange]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (answerTimeoutRef.current) {
        clearTimeout(answerTimeoutRef.current);
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Check if answer should be evaluated now
  const shouldEvaluateAnswer = useCallback((answerStr: string, correctAnswer: number): boolean => {
    const answerNum = parseInt(answerStr);
    if (isNaN(answerNum)) return false;
    
    const correctAnswerStr = correctAnswer.toString();
    
    // If answer exactly matches, evaluate
    if (answerNum === correctAnswer) return true;
    
    // If answer is clearly wrong (not a prefix of correct answer), evaluate
    // For example: if correct is "12" and user typed "5", "5" is not a prefix of "12"
    if (!correctAnswerStr.startsWith(answerStr)) {
      return true;
    }
    
    // If answer could still be correct (is a prefix), wait for more digits
    return false;
  }, []);

  // Handle numeric pad click
  const handleNumberClick = useCallback((num: number) => {
    if (answerStatus !== 'pending' || isPaused) return;
    const newAnswer = userAnswer + num.toString();
    
    // Only check if answer is complete or clearly wrong
    if (currentFact && shouldEvaluateAnswer(newAnswer, currentFact.answer)) {
      const answerNum = parseInt(newAnswer);
      if (!isNaN(answerNum)) {
        // handleAnswer will set userAnswer, so don't set it here
        handleAnswer(answerNum);
      } else {
        // If not a valid number, just update the display
        setUserAnswer(newAnswer);
      }
    } else {
      // Answer is still being typed, just update display
      setUserAnswer(newAnswer);
    }
  }, [answerStatus, userAnswer, currentFact, shouldEvaluateAnswer, handleAnswer, isPaused]);

  // Handle keyboard input
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (answerStatus !== 'pending' || isPaused) return;
      
      if (e.key >= '0' && e.key <= '9') {
        const newAnswer = userAnswer + e.key;
        
        // Only check if answer is complete or clearly wrong
        if (currentFact && shouldEvaluateAnswer(newAnswer, currentFact.answer)) {
          const answerNum = parseInt(newAnswer);
          if (!isNaN(answerNum)) {
            // handleAnswer will set userAnswer, so don't set it here
            handleAnswer(answerNum);
          } else {
            // If not a valid number, just update the display
            setUserAnswer(newAnswer);
          }
        } else {
          // Answer is still being typed, just update display
          setUserAnswer(newAnswer);
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [answerStatus, userAnswer, currentFact, shouldEvaluateAnswer, handleAnswer, isPaused]);

  // Handle voice input
  const handleVoiceClick = () => {
    if (!recognitionRef.current || isListening) return;
    
    setIsListening(true);
    try {
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
    }
  };

  // Get timer color class based on remaining time
  const getTimerColorClass = () => {
    if (timerExpired) return styles.timerExpired;
    if (timeRemaining > 66) return styles.timerGreen;
    if (timeRemaining > 33) return styles.timerOrange;
    return styles.timerYellow;
  };

  // Get answer status class
  const getAnswerStatusClass = () => {
    if (answerStatus === 'correct') return styles.answerCorrect;
    if (answerStatus === 'incorrect') return styles.answerIncorrect;
    return styles.answerPending;
  };

  // Calculate results and group facts
  const calculateResults = useCallback(() => {
    const allFacts = generateAllFacts();
    const perfect: Fact[] = [];
    const mixed: Fact[] = [];
    const failedOnly: Fact[] = [];

    allFacts.forEach(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = factProgress.get(key);
      
      if (!progress) {
        // Not attempted
        return;
      }
      
      if (progress.totalIncorrect === 0 && progress.totalCorrect > 0) {
        perfect.push(fact);
      } else if (progress.totalIncorrect > 0 && progress.totalCorrect > 0) {
        mixed.push(fact);
      } else if (progress.totalIncorrect > 0 && progress.totalCorrect === 0) {
        failedOnly.push(fact);
      }
    });

    return { perfect, mixed, failedOnly };
  }, [factProgress, generateAllFacts]);

  // Calculate grade
  const calculateGrade = useCallback(() => {
    const allFacts = generateAllFacts();
    let totalFacts = 0;
    let failedFacts = 0;

    allFacts.forEach(fact => {
      const key = `${fact.multiplicand}x${fact.multiplier}`;
      const progress = factProgress.get(key);
      if (progress) {
        totalFacts++;
        if (progress.totalIncorrect > 0) {
          failedFacts++;
        }
      }
    });

    if (totalFacts === 0) return 'N/A';
    if (failedFacts === 0) return 'A+';
    
    const percentage = ((totalFacts - failedFacts) / totalFacts) * 100;
    if (percentage >= 95) return 'A';
    if (percentage >= 90) return 'A-';
    if (percentage >= 85) return 'B+';
    if (percentage >= 80) return 'B';
    if (percentage >= 75) return 'B-';
    if (percentage >= 70) return 'C+';
    if (percentage >= 65) return 'C';
    if (percentage >= 60) return 'C-';
    if (percentage >= 55) return 'D+';
    if (percentage >= 50) return 'D';
    return 'F';
  }, [factProgress, generateAllFacts]);

  // Resume from results
  const handleResume = useCallback(() => {
    // Clear any existing timers
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (answerTimeoutRef.current) {
      clearTimeout(answerTimeoutRef.current);
      answerTimeoutRef.current = null;
    }
    // Reset state
    setUserAnswer('');
    setAnswerStatus('pending');
    setCorrectAnswer(null);
    setTimerExpired(false);
    setTimeRemaining(100);
    setIsPaused(false);
    // Switch to practice mode and generate new question
    setViewMode('practice');
    // Small delay to ensure state is reset before generating question
    setTimeout(() => {
      generateQuestion();
    }, 50);
  }, [generateQuestion]);

  // Results display component
  const ResultsDisplay = () => {
    const { perfect, mixed, failedOnly } = calculateResults();
    const grade = calculateGrade();
    const isCompleted = viewMode === 'completed';

    return (
      <div className={styles.resultsContainer}>
        <div className={styles.resultsCard}>
          {isCompleted && (
            <div className={styles.completionHeader}>
              <h1 className={styles.completionTitle}>🎉 Congratulations!</h1>
              <p className={styles.completionMessage}>You&apos;ve mastered all times tables!</p>
              <div className={styles.gradeDisplay}>
                <span className={styles.gradeLabel}>Grade:</span>
                <span className={styles.gradeValue}>{grade}</span>
              </div>
            </div>
          )}
          
          {!isCompleted && (
            <div className={styles.resultsHeader}>
              <h2 className={styles.resultsTitle}>Session Results</h2>
              <div className={styles.gradeDisplay}>
                <span className={styles.gradeLabel}>Current Grade:</span>
                <span className={styles.gradeValue}>{grade}</span>
              </div>
            </div>
          )}

          <div className={styles.resultsGroups}>
            {/* Perfect Group */}
            {perfect.length > 0 && (
              <div className={styles.resultGroup}>
                <h3 className={styles.groupTitle}>Perfect (Never Failed)</h3>
                <div className={styles.factsGrid}>
                  {perfect.map(fact => (
                    <div key={`${fact.multiplicand}x${fact.multiplier}`} className={styles.factItem}>
                      {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mixed Group */}
            {mixed.length > 0 && (
              <div className={styles.resultGroup}>
                <h3 className={styles.groupTitle}>Mixed (Failed but Also Correct)</h3>
                <div className={styles.factsGrid}>
                  {mixed.map(fact => {
                    const key = `${fact.multiplicand}x${fact.multiplier}`;
                    const progress = factProgress.get(key);
                    return (
                      <div key={key} className={`${styles.factItem} ${styles.mixedFact}`}>
                        {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                        <span className={styles.factStats}>
                          ({progress?.totalCorrect}✓ / {progress?.totalIncorrect}✗)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Failed Only Group */}
            {failedOnly.length > 0 && (
              <div className={styles.resultGroup}>
                <h3 className={styles.groupTitle}>Failed Only</h3>
                <div className={styles.factsGrid}>
                  {failedOnly.map(fact => {
                    const key = `${fact.multiplicand}x${fact.multiplier}`;
                    const progress = factProgress.get(key);
                    return (
                      <div key={key} className={`${styles.factItem} ${styles.failedFact}`}>
                        {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                        <span className={styles.factStats}>
                          ({progress?.totalIncorrect}✗)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className={styles.resultsActions}>
            {isCompleted ? (
              <button onClick={handleStartOver} className={styles.startOverButton}>
                Start Over
              </button>
            ) : (
              <button onClick={handleResume} className={styles.resumeButton}>
                Resume Practice
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (viewMode === 'results' || viewMode === 'completed') {
    return <ResultsDisplay />;
  }

  // Init page - show Start Over or Continue
  if (viewMode === 'init') {
    const results = hasProgress ? calculateResults() : null;
    const grade = hasProgress ? calculateGrade() : null;
    
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.initScreen}>
            <div className={styles.initContent}>
              <h1 className={styles.initTitle}>Times Tables Practice</h1>
              <p className={styles.initDescription}>
                {hasProgress 
                  ? 'Welcome back! Continue practicing where you left off.'
                  : 'Practice your times tables from 1 to 12. Answer correctly to master each fact!'}
              </p>
              
              {/* Show results if there's progress */}
              {hasProgress && results && (
                <div className={`${styles.resultsContainer} ${styles.resultsContainerInline}`}>
                  <div className={styles.resultsCard}>
                    <div className={styles.resultsHeader}>
                      <h2 className={styles.completionTitle}>Your Progress</h2>
                      {grade && (
                        <div className={styles.gradeDisplay}>
                          <span className={styles.gradeLabel}>Grade:</span>
                          <span className={styles.gradeValue}>{grade}</span>
                        </div>
                      )}
                    </div>

                    <div className={styles.resultsGroups}>
                      {/* Perfect Group */}
                      {results.perfect.length > 0 && (
                        <div className={styles.resultGroup}>
                          <h3 className={styles.groupTitle}>Perfect (Never Failed)</h3>
                          <div className={styles.factsGrid}>
                            {results.perfect.map(fact => (
                              <div key={`${fact.multiplicand}x${fact.multiplier}`} className={styles.factItem}>
                                {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Mixed Group */}
                      {results.mixed.length > 0 && (
                        <div className={styles.resultGroup}>
                          <h3 className={styles.groupTitle}>Mixed (Failed but Also Correct)</h3>
                          <div className={styles.factsGrid}>
                            {results.mixed.map(fact => {
                              const key = `${fact.multiplicand}x${fact.multiplier}`;
                              const progress = factProgress.get(key);
                              return (
                                <div key={key} className={`${styles.factItem} ${styles.mixedFact}`}>
                                  {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                                  <span className={styles.factStats}>
                                    ({progress?.totalCorrect}✓ / {progress?.totalIncorrect}✗)
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Failed Only Group */}
                      {results.failedOnly.length > 0 && (
                        <div className={styles.resultGroup}>
                          <h3 className={styles.groupTitle}>Failed Only</h3>
                          <div className={styles.factsGrid}>
                            {results.failedOnly.map(fact => {
                              const key = `${fact.multiplicand}x${fact.multiplier}`;
                              const progress = factProgress.get(key);
                              return (
                                <div key={key} className={`${styles.factItem} ${styles.failedFact}`}>
                                  {fact.multiplicand} × {fact.multiplier} = {fact.answer}
                                  <span className={styles.factStats}>
                                    ({progress?.totalIncorrect}✗)
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              <div className={styles.initActions}>
                {hasProgress ? (
                  <button onClick={handleContinue} className={styles.startOverButton}>
                    Continue
                  </button>
                ) : (
                  <button onClick={handleStartOver} className={styles.startOverButton}>
                    Start Over
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Handle different view modes when there's no current fact
  if (!currentFact) {
    if (viewMode === 'practice') {
      // If in practice mode but no current fact, wait for question to be generated
      return (
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.initScreen}>
              <div className={styles.initContent}>
                <p className={styles.initDescription}>Loading...</p>
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    if (viewMode === 'completed') {
      // Only show congratulations if we're in completed mode
      return (
        <div className={styles.completionScreen}>
          <div className={styles.completionContent}>
            <h1 className={styles.completionTitle}>🎉 Congratulations!</h1>
            <p className={styles.completionMessage}>You&apos;ve mastered all times tables!</p>
          </div>
        </div>
      );
    }
  }

  // At this point, we should have a currentFact (all null cases handled above)
  if (!currentFact) {
    return null; // Should not happen, but TypeScript guard
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {/* Control Buttons */}
        <div className={styles.controlButtons}>
          <button
            onClick={() => {
              // Pause timer when opening settings
              if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
              }
              setShowSettings(true);
            }}
            className={styles.controlButton}
            title="Settings"
          >
            ⚙️ Settings
          </button>
          <button
            onClick={togglePause}
            className={styles.controlButton}
            title={isPaused ? 'Resume' : 'Pause'}
          >
            {isPaused ? '▶️ Resume' : '⏸️ Pause'}
          </button>
          <button
            onClick={handleEndSession}
            className={styles.controlButton}
            title="End Session"
          >
            🏁 End Session
          </button>
          <button
            onClick={handleClearClick}
            className={`${styles.controlButton} ${styles.clearButton}`}
            title="Clear All Progress"
          >
            🗑️ Clear
          </button>
        </div>
        
        {isPaused && (
          <div className={styles.pausedIndicator}>
            <p>⏸️ Paused</p>
          </div>
        )}

        {/* Timer Bar */}
        <div className={styles.timerSection}>
          <div className={styles.timerBar}>
            <div
              className={`${styles.timerFill} ${getTimerColorClass()}`}
              style={{ width: `${Math.max(timeRemaining, 0)}%` }}
            />
          </div>
          {timerExpired && answerStatus === 'pending' && (
            <p className={styles.timerExpiredMessage}>
              Time&apos;s up! You can still answer, but it will be marked as incorrect.
            </p>
          )}
        </div>

        {/* Question Display */}
        <div className={styles.questionSection}>
          <div className={styles.questionText}>
            {currentFact.multiplicand} × {currentFact.multiplier} =
          </div>
          
          <div className={styles.answerContainer}>
            <div className={`${styles.answerText} ${getAnswerStatusClass()}`}>
              {userAnswer || '?'}
            </div>
            
            {answerStatus === 'correct' && (
              <span className={styles.checkmark}>✓</span>
            )}
            
            {answerStatus === 'incorrect' && (
              <>
                <span className={styles.cross}>✗</span>
                <div className={styles.correctAnswer}>
                  = {correctAnswer}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Numeric Pad */}
        <div className={styles.numericPad}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleNumberClick(num)}
              disabled={answerStatus !== 'pending' || isPaused}
              className={styles.numberButton}
            >
              {num}
            </button>
          ))}
          <button
            onClick={() => handleNumberClick(0)}
            disabled={answerStatus !== 'pending' || isPaused}
            className={`${styles.numberButton} ${styles.zeroButton}`}
          >
            0
          </button>
        </div>

        {/* Voice Button */}
        {recognition && (
          <div className={styles.actionButtons}>
            <button
              onClick={handleVoiceClick}
              disabled={answerStatus !== 'pending' || isListening || isPaused}
              className={`${styles.voiceButton} ${isListening ? styles.listening : styles.idle}`}
            >
              {isListening ? '🎤 Listening...' : '🎤 Voice'}
            </button>
          </div>
        )}

        {/* Progress Info */}
        <div className={styles.progressInfo}>
          <p className={styles.progressText}>
            Progress: {Math.max(0, factProgress.get(`${currentFact.multiplicand}x${currentFact.multiplier}`)?.consecutiveCorrect || 0)}/{settings.requiredConsecutiveCorrect}
          </p>
          <p className={styles.progressHint}>
            Use mouse, keyboard, or voice to answer. After {settings.requiredConsecutiveCorrect} correct answer{settings.requiredConsecutiveCorrect !== 1 ? 's' : ''}, this fact won&apos;t appear again.
          </p>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className={styles.settingsOverlay} onClick={() => {
          setShowSettings(false);
          // Resume timer if not paused and there's a current fact
          if (!isPaused && currentFact && answerStatus === 'pending') {
            startTimer();
          }
        }}>
          <div className={styles.settingsModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.settingsHeader}>
              <h2 className={styles.settingsTitle}>Settings</h2>
              <button
                onClick={() => {
                  setShowSettings(false);
                  // Resume timer if not paused and there's a current fact
                  if (!isPaused && currentFact && answerStatus === 'pending') {
                    startTimer();
                  }
                }}
                className={styles.settingsCloseButton}
                aria-label="Close settings"
              >
                ×
              </button>
            </div>

            <div className={styles.settingsContent}>
              {/* Required Consecutive Correct */}
              <div className={styles.settingsGroup}>
                <label className={styles.settingsLabel}>
                  Required Consecutive Correct:
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={settings.requiredConsecutiveCorrect}
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || 1;
                      handleSettingsChange({
                        ...settings,
                        requiredConsecutiveCorrect: Math.max(1, Math.min(10, value)),
                      });
                    }}
                    className={styles.settingsInput}
                  />
                </label>
              </div>

              {/* Error Penalty */}
              <div className={styles.settingsGroup}>
                <label className={styles.settingsLabel}>
                  Error Penalty:
                  <input
                    type="number"
                    min="-10"
                    max="0"
                    value={settings.errorPenalty}
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || -2;
                      handleSettingsChange({
                        ...settings,
                        errorPenalty: Math.max(-10, Math.min(0, value)),
                      });
                    }}
                    className={styles.settingsInput}
                  />
                </label>
                <p className={styles.settingsHint}>Negative value (e.g., -2 means subtract 2 on error)</p>
              </div>

              {/* Enabled Tables */}
              <div className={styles.settingsGroup}>
                <div className={styles.settingsTableHeader}>
                  <label className={styles.settingsLabel}>Enabled Tables:</label>
                  <div className={styles.settingsTableActions}>
                    <button
                      onClick={handleSelectAllTables}
                      className={styles.settingsActionButton}
                    >
                      Select All
                    </button>
                    <button
                      onClick={handleUnselectAllTables}
                      className={styles.settingsActionButton}
                    >
                      Unselect All
                    </button>
                  </div>
                </div>
                <div className={styles.settingsTablesGrid}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((table) => (
                    <label key={table} className={styles.settingsTableCheckbox}>
                      <input
                        type="checkbox"
                        checked={settings.enabledTables.includes(table)}
                        onChange={() => handleToggleTable(table)}
                      />
                      <span>{table}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.settingsFooter}>
              <button
                onClick={() => {
                  setShowSettings(false);
                  // Resume timer if not paused and there's a current fact
                  if (!isPaused && currentFact && answerStatus === 'pending') {
                    startTimer();
                  }
                }}
                className={styles.settingsSaveButton}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className={styles.settingsOverlay} onClick={() => setShowClearConfirm(false)}>
          <div className={styles.settingsModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.settingsHeader}>
              <h2 className={styles.settingsTitle}>Clear All Progress</h2>
              <button
                onClick={() => setShowClearConfirm(false)}
                className={styles.settingsCloseButton}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className={styles.settingsContent}>
              <p style={{ marginBottom: '1.5rem', fontSize: '1rem', lineHeight: '1.5' }}>
                Are you sure you want to clear all progress? This action cannot be undone.
              </p>
            </div>

            <div className={styles.settingsFooter}>
              <button
                onClick={() => {
                  setShowClearConfirm(false);
                  // Resume timer if not paused and there's a current fact
                  if (!isPaused && currentFact && answerStatus === 'pending') {
                    startTimer();
                  }
                }}
                className={styles.controlButton}
                style={{ marginRight: '0.5rem' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  clearStorage();
                }}
                className={`${styles.controlButton} ${styles.clearButton}`}
              >
                Clear All Progress
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}