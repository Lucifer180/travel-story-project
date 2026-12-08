import { Checkbox, Input, Modal, Popconfirm, Select, Switch, Table, Tag, Tooltip } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { MdDeleteOutline, MdEdit, MdLock, MdRefresh } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import { deleteUser, getPermissionList, getUsers, updateUser } from '../../api/admin.api';
import Navbar from '../../components/layout/Navbar';
import dayjs from '../../lib/dayjs';
import { useAuthStore } from '../../store/useAuthStore';
import { getInitials } from '../../utils/helper';

// Short names for the permission tags in the table
const SHORT_LABELS = {
  createStories: 'Create',
  editStories: 'Edit',
  deleteStories: 'Delete',
  shareStories: 'Share',
  uploadImages: 'Upload',
  useAI: 'AI',
};

const errorMessage = (err, fallback) => err.response?.data?.message || fallback;
const formatDate = (value) => (value ? dayjs(value).format('D MMM YYYY') : '—');

const AdminUsers = () => {
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user);
  const fetchUser = useAuthStore((s) => s.fetchUser);

  const [users, setUsers] = useState([]);
  const [permissionList, setPermissionList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [editing, setEditing] = useState(null); // a copy of the user being edited

  const load = async () => {
    setLoading(true);
    try {
      const [usersRes, permsRes] = await Promise.all([getUsers(), getPermissionList()]);
      setUsers(usersRes.data.users);
      setPermissionList(permsRes.data.permissions);
    } catch (err) {
      if (err.response?.status === 403) {
        navigate('/dashboard');
        return;
      }
      toast.error(errorMessage(err, 'Could not load users'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser().then((stillLoggedIn) => {
      if (!stillLoggedIn) navigate('/login');
    });
    load();
  }, []);

  // Non-admins who open /admin directly go back to their stories
  useEffect(() => {
    if (me && me.role !== 'admin') navigate('/dashboard');
  }, [me]);

  // Saves a change and puts the server's version of the user in the table
  const save = async (user, changes, successText = 'Saved') => {
    setSavingId(user._id);
    try {
      const res = await updateUser(user._id, changes);
      setUsers((list) => list.map((u) => (u._id === user._id ? { ...u, ...res.data.user } : u)));
      toast.success(successText);
      return true;
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save the change'));
      return false;
    } finally {
      setSavingId(null);
    }
  };

  const remove = async (user) => {
    try {
      const res = await deleteUser(user._id);
      setUsers((list) => list.filter((u) => u._id !== user._id));
      toast.success(res.data.message);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete the user'));
    }
  };

  const saveEditing = async () => {
    const original = users.find((u) => u._id === editing._id);
    const changes = {};
    for (const key of ['fullName', 'email', 'role', 'isActive']) {
      if (editing[key] !== original[key]) changes[key] = editing[key];
    }
    const permissionChanges = Object.fromEntries(
      permissionList
        .map(({ key }) => key)
        .filter((key) => editing.permissions[key] !== original.permissions[key])
        .map((key) => [key, editing.permissions[key]]),
    );
    if (Object.keys(permissionChanges).length) changes.permissions = permissionChanges;

    if (!Object.keys(changes).length) {
      setEditing(null);
      return;
    }
    if (await save(original, changes, `Updated ${editing.fullName}`)) setEditing(null);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users, query]);

  const stats = useMemo(() => ({
    total: users.length,
    admins: users.filter((u) => u.role === 'admin').length,
    disabled: users.filter((u) => !u.isActive).length,
  }), [users]);

  const columns = [
    {
      title: 'User',
      key: 'user',
      render: (_, user) => (
        <div className='flex items-center gap-3'>
          <div className='w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-cyan-50 text-primary font-medium text-sm'>
            {getInitials(user.fullName)}
          </div>
          <div className='min-w-0'>
            <p className='text-sm font-medium text-slate-900 flex items-center gap-1'>
              {user.fullName}
              {user._id === me?._id && <Tag color='cyan' className='ml-1'>You</Tag>}
              {user.lockedAdmin && (
                <Tooltip title='Admin set in ADMIN_EMAILS on the server. Change it in backend/.env.'>
                  <MdLock className='text-slate-400'/>
                </Tooltip>
              )}
            </p>
            <p className='text-xs text-slate-500 truncate'>{user.email}</p>
          </div>
        </div>
      ),
    },
    {
      title: 'Role',
      key: 'role',
      width: 130,
      filters: [{ text: 'Admin', value: 'admin' }, { text: 'User', value: 'user' }],
      onFilter: (value, user) => user.role === value,
      render: (_, user) => (
        <Select
          value={user.role}
          size='small'
          className='w-24'
          disabled={savingId === user._id || user.lockedAdmin || user._id === me?._id}
          onChange={(role) => save(user, { role }, `${user.fullName} is now ${role === 'admin' ? 'an admin' : 'a user'}`)}
          options={[{ value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }]}
        />
      ),
    },
    {
      title: 'Active',
      key: 'isActive',
      width: 90,
      render: (_, user) => (
        <Tooltip title={user.isActive ? 'Can log in' : 'Disabled: cannot log in'}>
          <Switch
            size='small'
            checked={user.isActive}
            loading={savingId === user._id}
            disabled={user._id === me?._id || user.lockedAdmin}
            onChange={(isActive) => save(user, { isActive }, `${user.fullName} ${isActive ? 'enabled' : 'disabled'}`)}
          />
        </Tooltip>
      ),
    },
    {
      title: 'Permissions',
      key: 'permissions',
      render: (_, user) => (
        user.role === 'admin' ? (
          <Tag color='gold'>All permissions (admin)</Tag>
        ) : (
          <div className='flex flex-wrap gap-1'>
            {permissionList.map(({ key, label }) => (
              <Tooltip key={key} title={`${label}: ${user.permissions[key] ? 'allowed' : 'not allowed'}`}>
                <Tag color={user.permissions[key] ? 'green' : 'default'} className={user.permissions[key] ? '' : 'line-through opacity-60'}>
                  {SHORT_LABELS[key] || key}
                </Tag>
              </Tooltip>
            ))}
          </div>
        )
      ),
    },
    {
      title: 'Stories',
      dataIndex: 'storyCount',
      width: 80,
      align: 'center',
      sorter: (a, b) => a.storyCount - b.storyCount,
    },
    {
      title: 'Joined',
      key: 'createdOn',
      width: 120,
      sorter: (a, b) => new Date(a.createdOn) - new Date(b.createdOn),
      render: (_, user) => <span className='text-xs text-slate-600'>{formatDate(user.createdOn)}</span>,
    },
    {
      title: 'Last login',
      key: 'lastLoginAt',
      width: 120,
      render: (_, user) => <span className='text-xs text-slate-600'>{formatDate(user.lastLoginAt)}</span>,
    },
    {
      title: '',
      key: 'actions',
      width: 90,
      render: (_, user) => (
        <div className='flex items-center gap-2'>
          <Tooltip title='Edit user'>
            <button className='text-xl text-slate-400 hover:text-primary' onClick={() => setEditing(structuredClone(user))}>
              <MdEdit/>
            </button>
          </Tooltip>
          {user._id !== me?._id && !user.lockedAdmin && (
            <Popconfirm
              title={`Delete ${user.fullName}?`}
              description={`This also deletes their ${user.storyCount} ${user.storyCount === 1 ? 'story' : 'stories'} and photos. It can't be undone.`}
              okText='Delete'
              okButtonProps={{ danger: true }}
              onConfirm={() => remove(user)}
            >
              <button className='text-xl text-slate-400 hover:text-red-500' title='Delete user'>
                <MdDeleteOutline/>
              </button>
            </Popconfirm>
          )}
        </div>
      ),
    },
  ];

  const isSelfEditing = editing && editing._id === me?._id;

  return (
    <div>
      <Navbar showSearch={false}/>
      <div className='container mx-auto py-8 px-4'>
        <div className='bg-white/90 rounded-2xl shadow-lg shadow-slate-200/60 p-6'>
          <div className='flex flex-wrap items-end justify-between gap-4 mb-5'>
            <div>
              <h1 className='text-2xl font-semibold text-slate-900'>Users &amp; permissions</h1>
              <p className='text-sm text-slate-500 mt-1'>
                Change roles, turn permissions on or off, disable or delete accounts. Changes apply immediately.
              </p>
            </div>
            <div className='flex items-center gap-2'>
              <Input.Search
                placeholder='Search name or email'
                allowClear
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className='w-64'
              />
              <Tooltip title='Reload'>
                <button className='btn-small py-[7px]' onClick={load}><MdRefresh className='text-lg'/></button>
              </Tooltip>
            </div>
          </div>

          <div className='grid grid-cols-3 gap-3 mb-5 max-w-xl'>
            {[['Users', stats.total], ['Admins', stats.admins], ['Disabled', stats.disabled]].map(([label, value]) => (
              <div key={label} className='rounded-xl bg-cyan-50/60 border border-cyan-100 px-4 py-3'>
                <p className='text-xs text-slate-500'>{label}</p>
                <p className='text-xl font-semibold text-slate-900'>{value}</p>
              </div>
            ))}
          </div>

          <Table
            rowKey='_id'
            columns={columns}
            dataSource={filtered}
            loading={loading}
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
            scroll={{ x: 1000 }}
            rowClassName={(user) => (user.isActive ? '' : 'opacity-60')}
          />

          {permissionList.length > 0 && (
            <div className='mt-6'>
              <h2 className='text-sm font-semibold text-slate-700 mb-2'>What each permission allows</h2>
              <div className='grid sm:grid-cols-2 lg:grid-cols-3 gap-2'>
                {permissionList.map(({ key, label }) => (
                  <div key={key} className='text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2'>
                    <span className='font-semibold text-slate-800'>{SHORT_LABELS[key] || key}</span>: {label}
                  </div>
                ))}
              </div>
              <p className='text-xs text-slate-400 mt-2'>
                Admins always have every permission. Viewing and searching your own stories is always allowed.
              </p>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        title={editing ? `Edit ${editing.fullName}` : ''}
        okText='Save changes'
        onOk={saveEditing}
        confirmLoading={Boolean(editing) && savingId === editing._id}
        onCancel={() => setEditing(null)}
        destroyOnHidden
      >
        {editing && (
          <div className='flex flex-col gap-4 pt-2'>
            <label className='flex flex-col gap-1'>
              <span className='input-label'>Full name</span>
              <Input value={editing.fullName} onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}/>
            </label>
            <label className='flex flex-col gap-1'>
              <span className='input-label'>Email</span>
              <Input
                value={editing.email}
                disabled={editing.lockedAdmin}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              />
            </label>
            <div className='flex flex-wrap gap-6'>
              <label className='flex flex-col gap-1'>
                <span className='input-label'>Role</span>
                <Select
                  value={editing.role}
                  className='w-32'
                  disabled={editing.lockedAdmin || isSelfEditing}
                  onChange={(role) => setEditing({ ...editing, role })}
                  options={[{ value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }]}
                />
              </label>
              <label className='flex flex-col gap-1'>
                <span className='input-label'>Account active</span>
                <Switch
                  checked={editing.isActive}
                  disabled={editing.lockedAdmin || isSelfEditing}
                  onChange={(isActive) => setEditing({ ...editing, isActive })}
                  className='w-fit'
                />
              </label>
            </div>
            <div>
              <span className='input-label'>Permissions</span>
              {editing.role === 'admin' ? (
                <p className='text-sm text-slate-500 mt-1'>Admins have every permission. Change the role to User to limit them.</p>
              ) : (
                <div className='flex flex-col gap-2 mt-2'>
                  {permissionList.map(({ key, label }) => (
                    <Checkbox
                      key={key}
                      checked={editing.permissions[key]}
                      onChange={(e) => setEditing({ ...editing, permissions: { ...editing.permissions, [key]: e.target.checked } })}
                    >
                      {label}
                    </Checkbox>
                  ))}
                </div>
              )}
            </div>
            {editing.lockedAdmin && (
              <p className='text-xs text-slate-400'>
                This admin is listed in ADMIN_EMAILS in backend/.env, so their email, role and status can only be changed there.
              </p>
            )}
          </div>
        )}
      </Modal>
      <ToastContainer/>
    </div>
  );
};

export default AdminUsers;
