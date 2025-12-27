import os
import json
# add russian translations

with open('wiktionary/clean.json', 'w', encoding='utf-8') as clean:
    with open('wiktionary/kaikki.org-dictionary-English-words.jsonl', encoding='utf-8') as dirty:
        for dirty_word in dirty:
            word = json.loads(dirty_word)
            for_removal = []
            clean_word = {
                'pos': word.get('pos'),
                # 'forms': word.get('forms'),
                # 'hyphenations': word.get('hyphenations'),
                'word': word.get('word'),
                'lang_code': word.get('lang_code'),
                # 'synonyms': word.get('synonyms'),
                # 'senses': word.get('senses'),
            }

            translations = []
            for translation in word.get('translations', []):
                if translation.get('lang_code') == 'ru':
                    new_translation = {
                        'sense': translation.get('sense'),
                        'word': translation.get('word')
                    }
                    translations.append(new_translation)
            
            if len(translations) > 0:
                clean_word['translations'] = translations

            hyphenations = []
            for hyphenation in word.get('hyphenations', []):
                new_hyphenation = '-'.join(hyphenation.get('parts'))
                hyphenations.append(new_hyphenation)
            
            if len(hyphenations) > 0:
                clean_word['hyphenations'] = hyphenations

            synonyms = []
            for synonym in word.get('synonyms', []):
                synonyms.append(synonym.get('word'))
            
            if len(synonyms) > 0:
                clean_word['synonyms'] = synonyms

            senses = []
            for sense in word.get('senses', []):
                new_sense = {}
                if len(sense.get('glosses', [])) > 0:
                    new_sense['glosses'] = sense.get('glosses')

                examples = []
                for example in sense.get('examples', []):
                    new_example = {
                        'type': example.get('type'),
                    }
                    ref = example.get('ref')
                    if ref:
                        new_example['ref'] = ref
                    text = example.get('text')
                    offsets = example.get('bold_text_offsets', [])
                    for offset in offsets[::-1]:
                        text = text[:offset[0]] + '<b>' + text[offset[0]:offset[1]] + '</b>' + text[offset[1]:]
                    
                    new_example['text'] = text
                    examples.append(new_example)
                
                if len(examples) > 0:
                    new_sense['examples'] = examples
                senses.append(new_sense)
            
            clean_word['senses'] = senses

            clean.write(json.dumps(clean_word, ensure_ascii=False, indent=None, separators=(',',':')))
            clean.write('\n')