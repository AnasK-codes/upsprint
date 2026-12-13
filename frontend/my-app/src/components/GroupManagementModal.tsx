"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, Copy, Check, LogOut, Users } from "lucide-react";
import { Group, GroupMember, api } from "@/services/api";

type Tab = "create" | "join";

interface GroupManagementModalProps {
  onClose: () => void;
  onGroupJoined: () => void;
}

export default function GroupManagementModal({
  onClose,
  onGroupJoined,
}: GroupManagementModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>("create");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (activeTab === "create") {
        await api.createGroup(name, description);
      } else {
        await api.joinGroup(code);
      }
      onGroupJoined();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-surface rounded-2xl shadow-xl w-full max-w-md overflow-hidden relative"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted hover:text-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6">
          <h2 className="text-2xl font-bold text-ink mb-6 font-display">
            Manage Groups
          </h2>

          {/* Tabs */}
          <div className="flex gap-2 mb-6 bg-hover p-1 rounded-lg">
            {(["create", "join"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  setError(null);
                }}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                  activeTab === tab
                    ? "bg-surface text-accent shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                {tab === "create" ? "Create Group" : "Join Group"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {activeTab === "create" ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1">
                    Group Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-line focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                    placeholder="e.g. Batch 2024 Study Group"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-line focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all h-24 resize-none"
                    placeholder="Brief description about the group..."
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-sm font-medium text-ink mb-1">
                  Invite Code
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full px-4 py-2 rounded-lg border border-line focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all uppercase tracking-widest font-mono text-center text-lg"
                  placeholder="CODE"
                  maxLength={6}
                />
              </div>
            )}

            {error && (
              <p className="text-sm text-danger bg-danger-soft p-2 rounded border border-red-100">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#1E3A8A] text-white font-medium py-2.5 rounded-lg hover:bg-[#3B82F6] active:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading
                ? "Processing..."
                : activeTab === "create"
                  ? "Create Group"
                  : "Join Group"}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
