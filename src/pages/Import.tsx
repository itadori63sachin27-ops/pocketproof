import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { Category, ALL_CATEGORIES, CategoryRule } from '../data/repository';
import { parseStatementCsv, ParsedTransaction } from '../lib/importer';
import { categorizeDescription } from '../lib/categorize';
import { formatPaise } from '../lib/money';
import { formatDisplayDate } from '../lib/dates';
import {
  FileSpreadsheet,
  Upload,
  Check,
  AlertCircle,
  FileCheck,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

export const Import: React.FC = () => {
  const navigate = useNavigate();
  const { repository, userId, refreshData } = useRepository();

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedTransaction[]>([]);
  const [categoryRules, setCategoryRules] = useState<CategoryRule[]>([]);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadRules() {
      try {
        const rules = await repository.getCategoryRules(userId);
        setCategoryRules(rules);
      } catch (err) {
        console.error('Failed to load category rules:', err);
      }
    }
    loadRules();
  }, [repository, userId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFile(file);
    setIsParsing(true);
    setErrorMsg(null);
    setImportResult(null);

    try {
      const text = await file.text();
      const rawTransactions = await parseStatementCsv(text);

      if (rawTransactions.length === 0) {
        setErrorMsg('No valid transactions found in this CSV. Please check the file headers.');
        setIsParsing(false);
        return;
      }

      // Auto-categorize each row
      const categorized = rawTransactions.map(t => ({
        ...t,
        category: categorizeDescription(t.description, categoryRules),
      }));

      setParsedRows(categorized);
    } catch (err) {
      console.error('Failed to parse statement CSV:', err);
      setErrorMsg('Failed to read or parse the CSV file.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleCategoryChange = async (index: number, newCategory: Category) => {
    const updated = [...parsedRows];
    updated[index].category = newCategory;
    setParsedRows(updated);

    // Save a personal rule for merchant keyword (first word or key part)
    const desc = updated[index].description;
    const words = desc.toLowerCase().split(/[\s,.-]+/);
    const keyword = words.find(w => w.length >= 3 && !['upi', 'ref', 'pay', 'transfer'].includes(w));

    if (keyword) {
      try {
        const newRule = await repository.addCategoryRule({
          user_id: userId,
          keyword,
          category: newCategory,
        });
        setCategoryRules(prev => [newRule, ...prev]);
      } catch (err) {
        console.error('Failed to save learning rule:', err);
      }
    }
  };

  const handleToggleCredit = (index: number) => {
    const updated = [...parsedRows];
    updated[index].isIncludedAsIncome = !updated[index].isIncludedAsIncome;
    setParsedRows(updated);
  };

  const handleConfirmImport = async () => {
    setIsImporting(true);
    setErrorMsg(null);

    try {
      const expensesToImport: {
        amount_paise: bigint;
        category: Category;
        note: string;
        spent_on: string;
        group_id: null;
        import_hash: string;
      }[] = [];

      let importedIncomeCount = 0;

      for (const t of parsedRows) {
        if (t.type === 'debit') {
          expensesToImport.push({
            amount_paise: t.amountPaise,
            category: t.category,
            note: t.description,
            spent_on: t.date,
            group_id: null,
            import_hash: t.importHash,
          });
        } else if (t.type === 'credit' && t.isIncludedAsIncome) {
          // Import credit row as extra income
          await repository.addIncome({
            user_id: userId,
            amount_paise: t.amountPaise,
            received_on: t.date,
            note: t.description,
          });
          importedIncomeCount++;
        }
      }

      const { importedCount, skippedCount } = await repository.importExpenses(
        userId,
        expensesToImport
      );

      setImportResult({
        imported: importedCount + importedIncomeCount,
        skipped: skippedCount,
      });

      await refreshData();
    } catch (err) {
      console.error('Failed to import transactions:', err);
      setErrorMsg('Error saving imported transactions.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Top Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center">
            <FileSpreadsheet size={18} />
          </div>
          <h1 className="text-lg font-bold text-white">Import Statement</h1>
        </div>
        <p className="text-xs text-slate-400">
          Upload SBI, HDFC, ICICI, Paytm, GPay, or PhonePe CSV exports. Parsed 100% in your browser.
        </p>
      </div>

      {/* Privacy Guarantee Banner */}
      <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-3 flex items-center gap-2.5 text-xs text-slate-300">
        <ShieldCheck size={20} className="text-emerald-400 shrink-0" />
        <span>Your statement is parsed entirely in your browser. No files are ever sent to any server.</span>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upload Zone */}
      {!parsedRows.length && (
        <div className="border-2 border-dashed border-slate-700 hover:border-teal-500/60 bg-slate-900/60 rounded-3xl p-8 text-center transition-colors relative">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div className="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-400 mx-auto flex items-center justify-center mb-3">
            <Upload size={24} />
          </div>
          <h3 className="text-sm font-bold text-white">
            {isParsing ? 'Parsing statement in browser...' : 'Choose or Drop Bank/UPI CSV'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
            Supports standard CSV formats with Date, Description, and Debit / Credit amounts.
          </p>
        </div>
      )}

      {/* Import Success Screen */}
      {importResult && (
        <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-3xl p-5 text-center space-y-3">
          <FileCheck size={36} className="text-emerald-400 mx-auto" />
          <h3 className="text-base font-extrabold text-white">Statement Import Complete!</h3>
          <div className="text-xs text-emerald-200/90 space-y-1">
            <p>
              Successfully imported <strong>{importResult.imported}</strong> new transactions.
            </p>
            {importResult.skipped > 0 && (
              <p className="text-amber-300">
                Skipped <strong>{importResult.skipped}</strong> duplicate rows already in your records.
              </p>
            )}
          </div>
          <div className="pt-2">
            <button
              onClick={() => navigate('/')}
              className="py-2.5 px-6 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Back to Home</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Parsed Rows Review Table */}
      {parsedRows.length > 0 && !importResult && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">
                Found {parsedRows.length} transactions {csvFile ? `from ${csvFile.name}` : ''}
              </span>
              <span className="text-[10px] text-slate-400">
                Review categories and income toggles before saving.
              </span>
            </div>
            <button
              onClick={() => {
                setParsedRows([]);
                setCsvFile(null);
              }}
              className="text-xs text-slate-400 hover:text-white underline"
            >
              Upload another
            </button>
          </div>

          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
            {parsedRows.map((t, idx) => (
              <div
                key={idx}
                className="bg-slate-800/70 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5 max-w-[200px]">
                    <span className="font-semibold text-white block truncate">
                      {t.description}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatDisplayDate(t.date)}
                    </span>
                  </div>
                  <span
                    className={`font-bold text-sm ${
                      t.type === 'debit' ? 'text-white' : 'text-emerald-400'
                    }`}
                  >
                    {t.type === 'debit' ? '-' : '+'}
                    {formatPaise(t.amountPaise)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-700/50">
                  {t.type === 'debit' ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">Category:</span>
                      <select
                        value={t.category}
                        onChange={e => handleCategoryChange(idx, e.target.value as Category)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-[11px] text-emerald-400 font-semibold focus:outline-none"
                      >
                        {ALL_CATEGORIES.map(c => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">Credit received</span>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(t.isIncludedAsIncome)}
                          onChange={() => handleToggleCredit(idx)}
                          className="rounded text-emerald-500 focus:ring-0"
                        />
                        <span className="text-[11px] text-slate-300 font-medium">Income?</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Confirm Import Button */}
          <button
            type="button"
            disabled={isImporting}
            onClick={handleConfirmImport}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            <Check size={18} strokeWidth={3} />
            <span>
              {isImporting
                ? 'Importing...'
                : `Confirm Import (${parsedRows.filter(r => r.type === 'debit' || r.isIncludedAsIncome).length} Items)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
