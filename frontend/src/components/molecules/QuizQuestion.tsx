import React from 'react';
import { motion } from 'framer-motion';

interface QuizQuestionProps {
  question: {
    id: number;
    text: string;
    options: string[];
  };
  selectedOption?: string;
  onSelect: (option: string) => void;
  index: number;
}

const QuizQuestion: React.FC<QuizQuestionProps> = ({ question, selectedOption, onSelect, index }) => {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.25 }}
      className="space-y-6 py-4"
    >
      <h2 className="font-extrabold text-nx-text text-lg leading-snug">
        {index + 1}. {question.text}
      </h2>
      
      <div className="space-y-3">
        {question.options.map((option) => {
          const isSelected = selectedOption === option;
          
          return (
            <label 
              key={option} 
              className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer select-none transition-all duration-200 ${
                isSelected 
                  ? 'bg-nx-accent/10 border-nx-accent text-nx-text font-semibold' 
                  : 'bg-nx-surface border-nx-border text-nx-text-muted hover:bg-nx-raised hover:text-nx-text hover:border-nx-border-strong'
              }`}
            >
              <input 
                type="radio" 
                name={`q-${question.id}`} 
                value={option}
                checked={isSelected}
                onChange={() => onSelect(option)}
                className="w-4 h-4 accent-amber-500 shrink-0"
              />
              <span className="text-sm">{option}</span>
            </label>
          );
        })}
      </div>
    </motion.div>
  );
};

export default QuizQuestion;
