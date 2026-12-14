import type { Card, Deck } from '../lib/types'
import { quizFromCards } from '../lib/generate'

function deck(id: string, title: string, subject: string, description: string, pairs: [string, string][]): Deck {
  const cards: Card[] = pairs.map(([front, back], i) => ({ id: `${id}-c${i}`, front, back }))
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  return {
    id, title, subject, description, cards,
    quiz: quizFromCards(cards, rand).map((q, i) => ({ ...q, id: `${id}-q${i}` })),
    source: { kind: 'sample' }, createdAt: 0, updatedAt: 0,
  }
}

export const SAMPLE_DECKS: Deck[] = [
  deck('sample-cell', 'Cell Biology Basics', 'Biology', 'Organelles and what they do.', [
    ['What is the mitochondrion?', 'The organelle that produces most of the cell\'s ATP through cellular respiration'],
    ['What is the nucleus?', 'The membrane-bound organelle that holds the cell\'s DNA'],
    ['What are ribosomes?', 'Structures that build proteins by translating mRNA'],
    ['What is the cell membrane?', 'A phospholipid bilayer that controls what enters and leaves the cell'],
    ['What is the chloroplast?', 'The organelle in plant cells where photosynthesis happens'],
    ['What is the Golgi apparatus?', 'The organelle that modifies, sorts and packages proteins'],
    ['What are lysosomes?', 'Vesicles with enzymes that break down waste and old cell parts'],
    ['What is the endoplasmic reticulum?', 'A network of membranes that makes proteins (rough ER) and lipids (smooth ER)'],
  ]),
  deck('sample-ph-history', 'Philippine History Essentials', 'History', 'Key people and events.', [
    ['When did the Philippines declare independence from Spain?', 'June 12, 1898, in Kawit, Cavite'],
    ['Who founded the Katipunan?', 'Andrés Bonifacio, in 1892'],
    ['Who wrote Noli Me Tángere?', 'José Rizal'],
    ['What was the EDSA People Power Revolution?', 'The peaceful 1986 uprising that ended the Marcos regime'],
    ['When did the Philippines gain independence from the United States?', 'July 4, 1946'],
    ['Who was the first president of the Philippine Republic?', 'Emilio Aguinaldo'],
  ]),
  deck('sample-cs', 'Intro to Programming', 'Computer Science', 'Core vocabulary for beginners.', [
    ['What is a variable?', 'A named storage location that holds a value'],
    ['What is a function?', 'A reusable block of code that performs a task and can return a value'],
    ['What is a loop?', 'A structure that repeats a block of code while a condition holds'],
    ['What is an array?', 'An ordered collection of values accessed by index'],
    ['What is recursion?', 'When a function calls itself to solve smaller instances of a problem'],
    ['What is a boolean?', 'A data type with only two values: true or false'],
    ['What is an algorithm?', 'A finite sequence of steps that solves a problem'],
  ]),
]
