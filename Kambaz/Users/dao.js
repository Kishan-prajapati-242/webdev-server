import { User } from './model.js';
import { hashPassword, verifyPassword } from './password.js';

// Usernames are matched case-insensitively, as in A5.
const anyCase = { locale: 'en', strength: 2 };
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const userDao = {
  findAllUsers: () => User.find().lean(),
  findUserById: (id) => User.findById(id).lean(),
  findUsersByRole: (role) => User.find({ role }).lean(),
  findUsersByPartialName: (name) => {
    const pattern = new RegExp(escapeRegex(name), 'i');
    return User.find({ $or: [{ firstName: pattern }, { lastName: pattern }] }).lean();
  },
  findUserByUsername: (username) => User.findOne({ username }).collation(anyCase).lean(),
  // Look up by username, then check the hash in code (the password itself is case-sensitive).
  findUserByCredentials: async (username, password) => {
    const user = await User.findOne({ username }).collation(anyCase).select('+password').lean();
    if (!user || !await verifyPassword(password, user.password)) return null;
    delete user.password;
    return user;
  },
  createUser: async (user) => {
    const created = await User.create({ ...user, password: await hashPassword(user.password) });
    return User.findById(created._id).lean(); // re-read so the password hash is not returned
  },
  updateUser: async (id, changes) => {
    if (changes.password) changes = { ...changes, password: await hashPassword(changes.password) };
    return User.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean();
  },
  deleteUser: (id) => User.findByIdAndDelete(id).lean(),
};
