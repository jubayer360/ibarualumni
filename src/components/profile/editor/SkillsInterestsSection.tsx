import React, { useState } from 'react';
import { Tag, Sparkles, Plus, X, Trophy, Globe2 } from 'lucide-react';
import { IBAJourneyItem, ActivityType } from '../../../types/database.types';

interface SkillsInterestsSectionProps {
  skills: string[];
  interests: string[];
  languages: string[];
  journey: IBAJourneyItem[];
  onSkillsChange: (skills: string[]) => void;
  onInterestsChange: (interests: string[]) => void;
  onLanguagesChange: (languages: string[]) => void;
  onJourneyChange: (journey: IBAJourneyItem[]) => void;
}

const POPULAR_SKILLS = [
  'Brand Strategy', 'FMCG Marketing', 'Consumer Insights', 
  'Digital Transformation', 'Financial Modeling', 'Supply Chain Management',
  'Strategic Planning', 'Data Analytics', 'Business Development',
  'Key Account Management', 'Product Marketing', 'Executive Leadership'
];

const POPULAR_INTERESTS = [
  'Sustainable Business', 'Venture Capital', 'AI & Automation', 
  'E-Commerce Growth', 'Mentorship', 'Behavioral Economics',
  'Fintech Innovation', 'Emerging Markets'
];

const ACTIVITY_CATEGORIES: ActivityType[] = [
  'Competition',
  'Club',
  'Leadership',
  'Volunteering',
  'Campus Ambassador',
  'Award',
  'Project',
  'Entrepreneurship',
  'Certification',
  'Other'
];

export const SkillsInterestsSection: React.FC<SkillsInterestsSectionProps> = ({
  skills,
  interests,
  languages,
  journey,
  onSkillsChange,
  onInterestsChange,
  onLanguagesChange,
  onJourneyChange
}) => {
  const [skillInput, setSkillInput] = useState('');
  const [interestInput, setInterestInput] = useState('');
  const [languageInput, setLanguageInput] = useState('');

  // Activity form
  const [showAddAct, setShowAddAct] = useState(false);
  const [actData, setActData] = useState<{
    activity_type: ActivityType;
    name: string;
    organization: string;
    role: string;
    result: string;
    start_date: string;
    end_date: string;
  }>({
    activity_type: 'Competition',
    name: '',
    organization: 'IBA Business Club',
    role: 'Participant / Team Lead',
    result: 'Champion / Top Finalist',
    start_date: '2018',
    end_date: '2019'
  });

  const handleAddSkill = (skill: string) => {
    const trimmed = skill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      onSkillsChange([...skills, trimmed]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    onSkillsChange(skills.filter(s => s !== skill));
  };

  const handleAddInterest = (interest: string) => {
    const trimmed = interest.trim();
    if (trimmed && !interests.includes(trimmed)) {
      onInterestsChange([...interests, trimmed]);
      setInterestInput('');
    }
  };

  const handleRemoveInterest = (interest: string) => {
    onInterestsChange(interests.filter(i => i !== interest));
  };

  const handleAddLanguage = (lang: string) => {
    const trimmed = lang.trim();
    if (trimmed && !languages.includes(trimmed)) {
      onLanguagesChange([...languages, trimmed]);
      setLanguageInput('');
    }
  };

  const handleRemoveLanguage = (lang: string) => {
    onLanguagesChange(languages.filter(l => l !== lang));
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actData.name.trim()) return;

    const newAct: IBAJourneyItem = {
      activity_type: actData.activity_type,
      name: actData.name.trim(),
      organization: actData.organization.trim() || undefined,
      role: actData.role.trim() || undefined,
      result: actData.result.trim() || undefined,
      start_date: actData.start_date.trim() || undefined,
      end_date: actData.end_date.trim() || undefined
    };

    onJourneyChange([newAct, ...journey]);
    setActData({
      activity_type: 'Competition',
      name: '',
      organization: '',
      role: '',
      result: '',
      start_date: '',
      end_date: ''
    });
    setShowAddAct(false);
  };

  const handleRemoveActivity = (idx: number) => {
    onJourneyChange(journey.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <span>Skills, Interests & IBA Journey</span>
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Highlight your functional proficiencies, passions, and memorable university engagements.
        </p>
      </div>

      {/* 1. Core Competencies & Skills */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
        <label className="block text-xs font-semibold text-slate-300">
          Core Professional Skills
        </label>

        {/* Input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSkill(skillInput);
              }
            }}
            placeholder="Type skill and press Enter (e.g. Brand Strategy)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => handleAddSkill(skillInput)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Add
          </button>
        </div>

        {/* Current chips */}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {skills.map(skill => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-300 border border-blue-500/30"
              >
                <span>{skill}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  className="text-blue-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Quick suggestions */}
        <div className="pt-2 border-t border-slate-800/60">
          <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1.5">
            Recommended IBA Skills:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_SKILLS.filter(s => !skills.includes(s)).slice(0, 7).map(s => (
              <button
                key={s}
                type="button"
                onClick={() => handleAddSkill(s)}
                className="px-2 py-0.5 rounded-md text-[11px] bg-slate-800/80 hover:bg-blue-600/20 text-slate-300 hover:text-blue-300 border border-slate-700/60 transition-colors cursor-pointer"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Focus Areas & Passions */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
        <label className="block text-xs font-semibold text-slate-300">
          Focus Areas & Industry Interests
        </label>

        <div className="flex gap-2">
          <input
            type="text"
            value={interestInput}
            onChange={(e) => setInterestInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddInterest(interestInput);
              }
            }}
            placeholder="Type interest area (e.g. Sustainable Business)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => handleAddInterest(interestInput)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Add
          </button>
        </div>

        {interests.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {interests.map(interest => (
              <span
                key={interest}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700"
              >
                <span>{interest}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveInterest(interest)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-slate-800/60">
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_INTERESTS.filter(i => !interests.includes(i)).slice(0, 5).map(i => (
              <button
                key={i}
                type="button"
                onClick={() => handleAddInterest(i)}
                className="px-2 py-0.5 rounded-md text-[11px] bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-slate-800 transition-colors cursor-pointer"
              >
                + {i}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Languages */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-2">
        <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <Globe2 className="w-3.5 h-3.5 text-indigo-400" />
          <span>Languages</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={languageInput}
            onChange={(e) => setLanguageInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddLanguage(languageInput);
              }
            }}
            placeholder="e.g. English (Fluent) or Bengali (Native)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={() => handleAddLanguage(languageInput)}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
          >
            Add
          </button>
        </div>
        {languages.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {languages.map(lang => (
              <span
                key={lang}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 font-mono"
              >
                <span>{lang}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveLanguage(lang)}
                  className="text-indigo-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 4. IBA Journey & Campus Activities */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>IBA Journey & Activities</span>
            </label>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Competitions, clubs, leadership, volunteering, or academic honours at Rajshahi University.
            </p>
          </div>
          {!showAddAct && (
            <button
              type="button"
              onClick={() => setShowAddAct(true)}
              className="px-3 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-semibold hover:bg-amber-500/25 inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add Activity</span>
            </button>
          )}
        </div>

        {showAddAct && (
          <form onSubmit={handleSaveActivity} className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/30 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Activity Category
                </label>
                <select
                  value={actData.activity_type}
                  onChange={(e) => setActData({ ...actData, activity_type: e.target.value as ActivityType })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                >
                  {ACTIVITY_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Name / Event *
                </label>
                <input
                  type="text"
                  required
                  value={actData.name}
                  onChange={(e) => setActData({ ...actData, name: e.target.value })}
                  placeholder="e.g. Battle of Minds or IBA Debating Club"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Role
                </label>
                <input
                  type="text"
                  value={actData.role}
                  onChange={(e) => setActData({ ...actData, role: e.target.value })}
                  placeholder="e.g. President / Team Lead"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Result / Award
                </label>
                <input
                  type="text"
                  value={actData.result}
                  onChange={(e) => setActData({ ...actData, result: e.target.value })}
                  placeholder="e.g. Champion / Winner"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Organizer
                </label>
                <input
                  type="text"
                  value={actData.organization}
                  onChange={(e) => setActData({ ...actData, organization: e.target.value })}
                  placeholder="e.g. BAT Bangladesh / IBA RU"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddAct(false)}
                className="px-3 py-1 rounded-lg border border-slate-800 text-xs text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
              >
                Add Activity
              </button>
            </div>
          </form>
        )}

        {journey.length > 0 && (
          <div className="space-y-2 pt-1">
            {journey.map((act, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      {act.activity_type}
                    </span>
                    <span className="text-xs font-bold text-white truncate">{act.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {act.role && <span>{act.role}</span>}
                    {act.result && <span className="text-emerald-400 ml-1.5">• {act.result}</span>}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveActivity(idx)}
                  className="text-slate-500 hover:text-rose-400 p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
