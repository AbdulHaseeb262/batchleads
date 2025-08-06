'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchUsers();
  }, [statusFilter]);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`/api/users?status=${statusFilter}`);
      setUsers(response.data.data.users);
    } catch (err) {
      setError(err.response?.data?.message || 'Error fetching users');
    }
    setLoading(false);
  };

  const handleAction = async (userId, action) => {
    if (action === 'delete' && !confirm('Are you sure you want to delete this user?')) {
      return;
    }
    try {
      await axios.put(`/api/users/${userId}?action=${action}`);
      fetchUsers(); // Refresh list
    } catch (err) {
      setError(err.response?.data?.message || `Error performing action: ${action}`);
    }
  };
  
  const handleDelete = async (userId) => {
      if (!confirm('Are you sure you want to permanently delete this user?')) {
          return;
      }
      try {
          await axios.delete(`/api/users/${userId}`);
          fetchUsers();
      } catch (err) {
          setError(err.response?.data?.message || 'Error deleting user');
      }
  }

  return (
    <div className="min-h-screen p-4 sm:p-8 font-cyber text-neon-cyan">
      <div className="absolute inset-0 bg-cyber-black bg-grid-cyber-cyan/[0.2] [mask-image:linear-gradient(to_bottom,white_5%,transparent_95%)]"></div>
      <main className="relative z-10 max-w-5xl mx-auto">
        <header className="flex items-center justify-between mb-8 animate-flicker">
          <h1 className="text-3xl sm:text-5xl font-bold uppercase glitch" data-text="Admin Matrix">
            Admin Matrix
          </h1>
          <div className="hidden sm:block">
            <Users className="w-12 h-12 text-neon-pink animate-glow" />
          </div>
        </header>

        <div className="flex justify-between items-center mb-6">
          <div className="flex space-x-2">
            {['all', 'pending', 'approved', 'rejected'].map(status => (
              <button 
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`cyber-btn text-xs ${statusFilter === status ? 'bg-neon-cyan text-cyber-black' : ''}`}>
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading && <p className="animate-pulse">// Loading transmissions...</p>}
        {error && 
          <div className="flex items-center p-4 mb-4 text-sm text-red-400 border border-red-400/30 rounded-lg bg-red-900/20">
            <AlertTriangle className="w-5 h-5 mr-3"/>
            <span className="font-mono">{error}</span>
          </div>
        }

        <div className="overflow-x-auto cyber-table">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase">
              <tr>
                <th scope="col" className="px-6 py-3">User</th>
                <th scope="col" className="px-6 py-3">Status</th>
                <th scope="col" className="px-6 py-3">Registered</th>
                <th scope="col" className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id} className="hover:bg-cyber-gray/50">
                  <td className="px-6 py-4">
                    <div className="font-bold">{user.username}</div>
                    <div className="text-xs text-neon-cyan/70">{user.email}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full status-${user.status}`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    {user.status === 'pending' && (
                      <>
                        <button onClick={() => handleAction(user._id, 'approve')} className="cyber-btn-green p-2"><CheckCircle size={16}/></button>
                        <button onClick={() => handleAction(user._id, 'reject')} className="cyber-btn-pink p-2"><XCircle size={16}/></button>
                      </>
                    )}
                    <button onClick={() => handleDelete(user._id)} className="cyber-btn-pink p-2"><AlertTriangle size={16}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}
