import React, { useState, useEffect } from 'react';
import { ChevronLeft, Plus, Edit3, Play, Download, Upload, Book, Trash2, Check, X, Search, Settings } from 'lucide-react';
import { scrapeWord } from './ox.js';

const FlashcardApp = () => {
  const [view, setView] = useState('sets');
  const [sets, setSets] = useState([]);
  const [currentSet, setCurrentSet] = useState(null);
  const [mode, setMode] = useState('edit');
  const [dictionaries, setDictionaries] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [trainingIndex, setTrainingIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [shuffledCards, setShuffledCards] = useState([]);
  const [learnedCards, setLearnedCards] = useState(new Set());
  const [touchStart, setTouchStart] = useState(null);
  const [swipeDirection, setSwipeDirection] = useState(null);

  // Load data from memory
  useEffect(() => {
    const savedSets = JSON.parse(localStorage.getItem('flashcardSets') || '[]');
    const savedDicts = JSON.parse(localStorage.getItem('dictionaries') || '[]');
    setSets(savedSets);
    setDictionaries(savedDicts);
  }, []);

  // Save sets to memory
  useEffect(() => {
    localStorage.setItem('flashcardSets', JSON.stringify(sets));
  }, [sets]);

  // Save dictionaries to memory
  useEffect(() => {
    localStorage.setItem('dictionaries', JSON.stringify(dictionaries));
  }, [dictionaries]);

  const createSet = (name) => {
    const newSet = {
      id: Date.now(),
      name,
      cards: [],
      created: new Date().toISOString()
    };
    setSets([...sets, newSet]);
  };

  const deleteSet = (id) => {
    setSets(sets.filter(s => s.id !== id));
  };

  const addCard = (term, definition) => {
    if (!currentSet) return;
    const updatedSets = sets.map(s => {
      if (s.id === currentSet.id) {
        return {
          ...s,
          cards: [...s.cards, { id: Date.now(), term, definition }]
        };
      }
      return s;
    });
    setSets(updatedSets);
    setCurrentSet(updatedSets.find(s => s.id === currentSet.id));
  };

  const updateCard = (cardId, term, definition) => {
    const updatedSets = sets.map(s => {
      if (s.id === currentSet.id) {
        return {
          ...s,
          cards: s.cards.map(c => c.id === cardId ? { ...c, term, definition } : c)
        };
      }
      return s;
    });
    setSets(updatedSets);
    setCurrentSet(updatedSets.find(s => s.id === currentSet.id));
  };

  const deleteCard = (cardId) => {
    const updatedSets = sets.map(s => {
      if (s.id === currentSet.id) {
        return {
          ...s,
          cards: s.cards.filter(c => c.id !== cardId)
        };
      }
      return s;
    });
    setSets(updatedSets);
    setCurrentSet(updatedSets.find(s => s.id === currentSet.id));
  };

  const searchDictionary = (term) => {
    const results = [];
    dictionaries.forEach(dict => {
      const entries = dict.entries.filter(e =>
        e.term.toLowerCase().includes(term.toLowerCase())
      );
      results.push(...entries.map(e => ({ ...e, source: dict.name })));
    });
    setSuggestions(results.slice(0, 5));
  };

  const exportSet = (set) => {
    const dataStr = JSON.stringify(set, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = `${set.name}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const exportAllSets = () => {
    const dataStr = JSON.stringify(sets, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', 'all-flashcard-sets.json');
    linkElement.click();
  };

  const importData = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        // @ts-ignore
        const data = JSON.parse(event.target.result);
        if (Array.isArray(data)) {
          setSets([...sets, ...data]);
        } else if (data.name && data.cards) {
          setSets([...sets, data]);
        } else if (data.entries) {
          setDictionaries([...dictionaries, data]);
        }
      } catch (err) {
        alert('Invalid file format');
      }
    };
    reader.readAsText(file);
  };

  const startTraining = () => {
    if (!currentSet || currentSet.cards.length === 0) return;
    const shuffled = [...currentSet.cards].sort(() => Math.random() - 0.5);
    setShuffledCards(shuffled);
    setTrainingIndex(0);
    setShowAnswer(false);
    setLearnedCards(new Set());
    setMode('train');
  };

  const handleTouchStart = (e) => {
    setTouchStart(e.touches[0].clientX);
    setSwipeDirection(null);
  };

  const handleTouchMove = (e) => {
    if (!touchStart) return;
    const diff = e.touches[0].clientX - touchStart;
    if (Math.abs(diff) > 50) {
      setSwipeDirection(diff > 0 ? 'right' : 'left');
    }
  };

  const handleTouchEnd = () => {
    if (swipeDirection === 'right') {
      markAsLearned(true);
    } else if (swipeDirection === 'left' && showAnswer) {
      markAsLearned(false);
    }
    setTouchStart(null);
    setSwipeDirection(null);
  };

  const markAsLearned = (learned) => {
    if (learned) {
      setLearnedCards(new Set([...learnedCards, shuffledCards[trainingIndex].id]));
    }

    if (trainingIndex < shuffledCards.length - 1) {
      setTrainingIndex(trainingIndex + 1);
      setShowAnswer(false);
    } else {
      setMode('complete');
    }
  };

  // Main view router
  if (view === 'sets') {
    return (
      <div className="min-h-screen bg-gray-50 pb-20">
        <div className="bg-white shadow-sm sticky top-0 z-10">
          <div className="px-4 py-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold">Flashcard Sets</h1>
            <div className="flex gap-2">
              <button onClick={() => setView('dictionaries')} className="p-2 hover:bg-gray-100 rounded-full">
                <Book size={20} />
              </button>
              <button onClick={exportAllSets} className="p-2 hover:bg-gray-100 rounded-full">
                <Download size={20} />
              </button>
              <label className="p-2 hover:bg-gray-100 rounded-full cursor-pointer">
                <Upload size={20} />
                <input type="file" accept=".json" onChange={importData} className="hidden" />
              </label>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {sets.map(set => (
            <div key={set.id} className="bg-white p-4 rounded-lg shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium">{set.name}</h3>
                <button onClick={() => deleteSet(set.id)} className="text-red-500 p-1">
                  <Trash2 size={18} />
                </button>
              </div>
              <p className="text-sm text-gray-600 mb-3">{set.cards.length} cards</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { setCurrentSet(set); setMode('edit'); setView('detail'); }}
                  className="flex-1 bg-blue-500 text-white py-2 rounded-lg flex items-center justify-center gap-2"
                >
                  <Edit3 size={16} /> Edit
                </button>
                <button
                  onClick={() => { setCurrentSet(set); startTraining(); setView('train'); }}
                  className="flex-1 bg-green-500 text-white py-2 rounded-lg flex items-center justify-center gap-2"
                  disabled={set.cards.length === 0}
                >
                  <Play size={16} /> Train
                </button>
              </div>
            </div>
          ))}

          <button
            onClick={() => {
              const name = prompt('Enter set name:');
              if (name) createSet(name);
            }}
            className="w-full bg-gray-200 text-gray-700 py-3 rounded-lg flex items-center justify-center gap-2 font-medium"
          >
            <Plus size={20} /> Create New Set
          </button>
        </div>
      </div>
    );
  }

  if (view === 'dictionaries') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white shadow-sm sticky top-0 z-10">
          <div className="px-4 py-4 flex items-center justify-between">
            <button onClick={() => setView('sets')} className="p-2 hover:bg-gray-100 rounded-full">
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-xl font-semibold">Dictionaries</h1>
            <label className="p-2 hover:bg-gray-100 rounded-full cursor-pointer">
              <Upload size={20} label="Upload dictionary"/>
              <input type="file" accept=".json" onChange={importData} className="hidden" />
            </label>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {dictionaries.map(dict => (
            <div key={dict.id || dict.name} className="bg-white p-4 rounded-lg shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">{dict.name}</h3>
                  <p className="text-sm text-gray-600">{dict.entries?.length || 0} entries</p>
                </div>
                <button
                  onClick={() => setDictionaries(dictionaries.filter(d => d.name !== dict.name))}
                  className="text-red-500 p-1"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-gray-700">
              Import dictionary files in JSON format with structure:<br />
              <code className="text-xs bg-white px-2 py-1 rounded mt-2 block">
                {`{ "name": "Dictionary Name", "entries": [{ "term": "word", "definition": "meaning" }] }`}
              </code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'detail' && mode === 'edit') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white shadow-sm sticky top-0 z-10">
          <div className="px-4 py-4 flex items-center justify-between">
            <button onClick={() => setView('sets')} className="p-2 hover:bg-gray-100 rounded-full">
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-lg font-semibold">{currentSet?.name}</h1>
            <button onClick={() => exportSet(currentSet)} className="p-2 hover:bg-gray-100 rounded-full">
              <Download size={20} />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {currentSet?.cards.map(card => (
            <EditCard
              // @ts-ignore
              key={card.id}
              card={card}
              onUpdate={updateCard}
              onDelete={deleteCard}
              dictionaries={dictionaries}
            />
          ))}

          <AddCard onAdd={addCard} dictionaries={dictionaries} />
        </div>
      </div>
    );
  }

  if (view === 'train' && mode === 'train' && shuffledCards.length > 0) {
    const card = shuffledCards[trainingIndex];
    const showTerm = true; // Math.random() > 0.5;

    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-500 to-blue-600 flex flex-col">
        <div className="p-4 flex items-center justify-between text-white">
          <button onClick={() => { setView('sets'); setMode('edit'); }} className="p-2">
            <ChevronLeft size={24} />
          </button>
          <span className="font-medium">{trainingIndex + 1} / {shuffledCards.length}</span>
          <div className="w-8"></div>
        </div>

        <div
          className="flex-1 flex items-center justify-center p-6"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className={`bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 transition-transform ${swipeDirection === 'right' ? 'translate-x-4' : swipeDirection === 'left' ? '-translate-x-4' : ''
              }`}
            onClick={() => setShowAnswer(true)}
          >
            <div className="text-center">
              <p className="text-sm text-gray-500 mb-4">{showTerm ? 'Term' : 'Definition'}</p>
              <p className="text-2xl font-semibold mb-6">{showTerm ? card.term : card.definition}</p>

              {showAnswer && (
                <div className="border-t pt-6 mt-6">
                  <p className="text-sm text-gray-500 mb-2">{showTerm ? 'Definition' : 'Term'}</p>
                  <p className="text-xl text-gray-700">{showTerm ? card.definition : card.term}</p>
                </div>
              )}

              {!showAnswer && (
                <p className="text-sm text-gray-400">Tap to reveal</p>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 flex gap-4">
          <button
            onClick={() => markAsLearned(false)}
            className="flex-1 bg-red-500 text-white py-4 rounded-xl flex items-center justify-center gap-2 font-medium"
          >
            <X size={24} /> Not Yet
          </button>

          <button
            onClick={() => markAsLearned(true)}
            className="flex-1 bg-green-500 text-white py-4 rounded-xl flex items-center justify-center gap-2 font-medium"
          >
            <Check size={24} /> Learned
          </button>
        </div>

        <p className="text-center text-white text-sm pb-4">
          Swipe right for learned, left for not yet
        </p>
      </div>
    );
  }

  if (mode === 'complete') {
    const learned = learnedCards.size;
    const total = shuffledCards.length;

    return (
      <div className="min-h-screen bg-gradient-to-b from-green-500 to-green-600 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-2xl p-8 text-center max-w-md w-full">
          <div className="text-6xl mb-4">🎉</div>
          <h2 className="text-2xl font-bold mb-4">Training Complete!</h2>
          <p className="text-gray-600 mb-6">
            You marked {learned} out of {total} cards as learned
          </p>
          <div className="space-y-3">
            <button
              onClick={() => { startTraining(); setView('train'); }}
              className="w-full bg-blue-500 text-white py-3 rounded-lg font-medium"
            >
              Train Again
            </button>
            <button
              onClick={() => { setView('sets'); setMode('edit'); }}
              className="w-full bg-gray-200 text-gray-700 py-3 rounded-lg font-medium"
            >
              Back to Sets
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

const EditCard = ({ card, onUpdate, onDelete, dictionaries }) => {
  const [editing, setEditing] = useState(false);
  const [term, setTerm] = useState(card.term);
  const [definition, setDefinition] = useState(card.definition);

  if (!editing) {
    return (
      <div className="bg-white p-4 rounded-lg shadow-sm">
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1">
            <p className="font-medium">{card.term}</p>
            <p className="text-sm text-gray-600 mt-1">{card.definition}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEditing(true)} className="text-blue-500 p-1">
              <Edit3 size={16} />
            </button>
            <button onClick={() => onDelete(card.id)} className="text-red-500 p-1">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm">
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        className="w-full border rounded px-3 py-2 mb-2"
        placeholder="Term"
      />
      <textarea
        value={definition}
        onChange={(e) => setDefinition(e.target.value)}
        className="w-full border rounded px-3 py-2 mb-2 min-h-[80px]"
        placeholder="Definition"
      />
      <div className="flex gap-2">
        <button
          onClick={() => {
            onUpdate(card.id, term, definition);
            setEditing(false);
          }}
          className="flex-1 bg-blue-500 text-white py-2 rounded"
        >
          Save
        </button>
        <button
          onClick={() => {
            setTerm(card.term);
            setDefinition(card.definition);
            setEditing(false);
          }}
          className="flex-1 bg-gray-200 py-2 rounded"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

const AddCard = ({ onAdd, dictionaries }) => {
  const [term, setTerm] = useState('');
  const [definition, setDefinition] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  const searchDictionaries = async (searchTerm) => {
    console.log('in searchDictionaries');
    if (!searchTerm) {
      setSuggestions([]);
      return;
    }

    const results = [];
    // call api
    scrapeWord(searchTerm, (results) => setSuggestions(suggestions.concat(results)));
    // const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${searchTerm}`);
    // if (response.status != 200) {
    //   console.error(await response.json());
    //   setSuggestions([]);
    //   return;
    // }
    // const word = await response.json();
    // word.meanings.forEach((meaning) => {
    //   const pos = meaning.partOfSpeech.slice(0, 3);
    //   meaning.definitions.forEach((definition) => {
    //     results.push(`(${pos}) ${definition.definition}: ${definition.example}`);
    //   })
    // })
    // setSuggestions(results.slice(0, 5));
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm">
      <div className="relative mb-2">
        <input
          value={term}
          onChange={(e) => {
            console.log(e.target.value);
            setSuggestions([]);
            setTerm(e.target.value);
            searchDictionaries(e.target.value);
          }}
          className="w-full border rounded px-3 py-2"
          placeholder="Term"
        />
        {suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 bg-white border rounded shadow-lg mt-1 max-h-48 overflow-y-auto z-10">
            {suggestions.map((sug, idx) => (
              <div
                key={idx}
                onClick={() => {
                  setTerm(sug.term);
                  setDefinition(sug.definition);
                  setSuggestions([]);
                }}
                className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
              >
                <p className="font-medium text-sm">{sug.term}</p>
                <p className="text-xs text-gray-600">{sug.definition}</p>
                <p className="text-xs text-gray-400 mt-1">{sug.source}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      <textarea
        value={definition}
        onChange={(e) => setDefinition(e.target.value)}
        className="w-full border rounded px-3 py-2 mb-2 min-h-[80px]"
        placeholder="Definition"
      />
      <div className="flex gap-2">
        <button
          onClick={() => {
            if (term && definition) {
              onAdd(term, definition);
              setTerm('');
              setDefinition('');
              setSuggestions([]);
            }
          }}
          className="flex-1 bg-green-500 text-white py-2 rounded"
        >
          Add
        </button>
      </div>
    </div>
  );
};

export default FlashcardApp;