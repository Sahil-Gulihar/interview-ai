'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { jobs, interviews } from '@/lib/api';

interface Job {
  id: string;
  title: string;
  description: string;
  interviewPrompt: string;
  createdAt: string;
}

interface Interview {
  id: string;
  jobId: string;
  jobTitle: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [jobList, setJobList] = useState<Job[]>([]);
  const [interviewList, setInterviewList] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateJob, setShowCreateJob] = useState(false);
  const [creating, setCreating] = useState(false);

  const [newJob, setNewJob] = useState({
    title: '',
    description: '',
    interviewPrompt: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [jobsRes, interviewsRes] = await Promise.all([
        jobs.list(),
        interviews.list(),
      ]);
      setJobList(jobsRes.data);
      setInterviewList(interviewsRes.data);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await jobs.create(newJob);
      setNewJob({ title: '', description: '', interviewPrompt: '' });
      setShowCreateJob(false);
      loadData();
    } catch (err) {
      console.error('Failed to create job:', err);
    } finally {
      setCreating(false);
    }
  }

  async function handleStartInterview(jobId: string) {
    try {
      const res = await interviews.create(jobId);
      router.push(`/interview/${res.data.id}`);
    } catch (err) {
      console.error('Failed to start interview:', err);
    }
  }

  async function handleDeleteJob(jobId: string) {
    if (!confirm('Are you sure you want to delete this job?')) return;
    try {
      await jobs.delete(jobId);
      loadData();
    } catch (err) {
      console.error('Failed to delete job:', err);
    }
  }

  function getStatusBadge(status: string) {
    const styles: Record<string, string> = {
      pending: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
      in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
      completed: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
      evaluated: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    };
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full ${styles[status] || styles.pending}`}>
        {status.replace('_', ' ')}
      </span>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <button
          onClick={() => setShowCreateJob(!showCreateJob)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
        >
          {showCreateJob ? 'Cancel' : 'Create Job'}
        </button>
      </div>

      {showCreateJob && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Create New Job
          </h2>
          <form onSubmit={handleCreateJob} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Job Title
              </label>
              <input
                type="text"
                required
                value={newJob.title}
                onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                placeholder="e.g., Senior Software Engineer"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Job Description
              </label>
              <textarea
                required
                rows={3}
                value={newJob.description}
                onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                placeholder="Describe the role, responsibilities, and requirements..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Interview Prompt
              </label>
              <textarea
                required
                rows={3}
                value={newJob.interviewPrompt}
                onChange={(e) => setNewJob({ ...newJob, interviewPrompt: e.target.value })}
                placeholder="Instructions for the AI interviewer (focus areas, style, etc.)..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Job'}
            </button>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Jobs</h2>
        </div>
        {jobList.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No jobs created yet. Create your first job to get started.
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {jobList.map((job) => (
              <li key={job.id} className="px-6 py-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{job.title}</h3>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{job.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleStartInterview(job.id)}
                      className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                    >
                      Start Interview
                    </button>
                    <button
                      onClick={() => handleDeleteJob(job.id)}
                      className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Past Interviews</h2>
        </div>
        {interviewList.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No interviews yet. Start an interview to see it here.
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {interviewList.map((interview) => (
              <li key={interview.id} className="px-6 py-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {interview.jobTitle}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {new Date(interview.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {getStatusBadge(interview.status)}
                    {interview.status === 'evaluated' && (
                      <button
                        onClick={() => router.push(`/evaluation/${interview.id}`)}
                        className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                      >
                        View Results
                      </button>
                    )}
                    {interview.status === 'in_progress' && (
                      <button
                        onClick={() => router.push(`/interview/${interview.id}`)}
                        className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                      >
                        Continue
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
