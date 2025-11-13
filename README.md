# Times Tables Practice App

A Next.js application for practicing multiplication tables from 1 to 12 with multiple input methods and intelligent progress tracking.

## Features

### 🎯 Question System
- Random questions from times tables 1-12
- Tracks consecutive correct answers for each fact
- After 3 consecutive correct answers, that fact is mastered and won't appear again
- One wrong answer resets the consecutive count for that fact

### ⏱️ Timer System
- 30-second timer with visual progress bar
- Three color sections: Green (66-100%), Orange (33-66%), Yellow (0-33%)
- When timer expires, you can still answer but it will be marked as incorrect
- Timer resets for each new question

### 🎮 Multiple Input Methods
1. **Mouse/Touch**: Click on the numeric pad to enter answers
2. **Keyboard**: 
   - Type numbers (0-9) to enter digits
   - `Enter` to submit
   - `Backspace` to delete last digit
   - `Escape` to clear
3. **Voice**: Click the microphone button and speak the answer (requires browser support)

### ✅ Visual Feedback
- **Correct Answer**: 
  - Green checkmark (✓)
  - Green text color
  - Shows your answer
  
- **Incorrect Answer**:
  - Red X mark (✗)
  - Red text color
  - Shows your answer and the correct answer on the right

### 📊 Progress Tracking
- Displays consecutive correct answers for the current fact (X/3)
- Facts are automatically removed from the pool after 3 consecutive correct answers
- Completion message when all facts are mastered

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm, yarn, pnpm, or bun

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
npm start
```

## Technologies Used

- **Next.js 16** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Web Speech API** - Voice recognition (browser-dependent)

## Browser Compatibility

- Voice recognition requires a browser that supports the Web Speech API (Chrome, Edge, Safari)
- All other features work in modern browsers

## How to Use

1. Start the app and you'll see a random multiplication question
2. Enter your answer using any of the three input methods:
   - Click numbers on the pad
   - Type on your keyboard
   - Click the microphone and speak your answer
3. Submit your answer (or press Enter)
4. See immediate feedback with color coding
5. After 2 seconds, a new question appears
6. Keep practicing until you master all facts!

## License

This project is open source and available for personal and educational use.