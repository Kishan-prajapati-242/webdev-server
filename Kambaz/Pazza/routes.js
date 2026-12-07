import sanitizeHtml from 'sanitize-html';
import { asyncRoute } from '../asyncRoute.js';
import { enrollmentDao } from '../Enrollments/dao.js';
import { Folder, Post, Answer, Discussion, FolderSetup } from './models.js';

const defaults = ['hw1', 'hw2', 'hw3', 'project', 'exam', 'logistics', 'other', 'office_hours'];
const instructor = (user) => user?.role === 'FACULTY' || user?.role === 'TA';
const name = (user) => `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username;
const text = (input) => String(input ?? '').trim();
const html = (input) => sanitizeHtml(text(input), {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li', 'a', 'blockquote', 'h2', 'h3'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['https', 'http', 'mailto'],
}).trim();
const hasContent = (value) => value.replace(/<[^>]*>/g, '').replace(/&(?:nbsp|#160|#xa0);/gi, ' ').trim().length > 0;
const visible = (post, user) => !post.visibleTo.length || post.author === user._id ||
  post.visibleTo.includes(user._id) || (instructor(user) && post.visibleTo.includes('INSTRUCTORS'));
const canEdit = (item, user) => item.author === user._id || instructor(user);
const fail = (res, code, message) => res.status(code).json({ message });

export function registerPazza(app) {
  const base = '/api/courses/:courseId/pazza';
  // All Pazza routes require a signed-in course member. The instructor role
  // is checked again on the server for writes.
  app.use(base, asyncRoute(async (req, res, next) => {
    const user = req.session.currentUser;
    if (!user) return fail(res, 401, 'Sign in first');
    if (!await enrollmentDao.findEnrollment(user._id, req.params.courseId))
      return fail(res, 403, 'Join this course first');
    next();
  }));
  const faculty = (req, res, next) => instructor(req.session.currentUser) ? next() : fail(res, 403, 'Instructor only');
  const loadPost = async (req, res) => {
    const post = await Post.findOne({ _id: req.params.postId, course: req.params.courseId }).lean();
    if (!post || !visible(post, req.session.currentUser)) { fail(res, 404, 'Post not found'); return null; }
    return post;
  };
  const foldersFor = async (course) => {
    const setup = await FolderSetup.findOneAndUpdate({ _id: course },
      { $setOnInsert: { initialized: true } }, { upsert: true, includeResultMetadata: true });
    if (!setup.lastErrorObject.updatedExisting) {
      for (const [position, folderName] of defaults.entries()) await Folder.updateOne({ course, name: folderName },
        { $setOnInsert: { course, name: folderName, position } }, { upsert: true });
    }
    return Folder.find({ course }).sort({ position: 1, createdAt: 1 }).lean();
  };

  app.get(`${base}/folders`, asyncRoute(async (req, res) => res.json(await foldersFor(req.params.courseId))));
  app.post(`${base}/folders`, faculty, asyncRoute(async (req, res) => {
    const folderName = text(req.body.name);
    if (!folderName || folderName.length > 60) return fail(res, 400, 'Folder name must be 1–60 characters');
    const existing = await foldersFor(req.params.courseId);
    if (existing.some((x) => x.name.toLowerCase() === folderName.toLowerCase()))
      return fail(res, 409, 'Folder already exists');
    const position = Math.max(-1, ...existing.map((folder) => folder.position ?? -1)) + 1;
    return res.status(201).json(await Folder.create({ course: req.params.courseId, name: folderName, position }));
  }));
  app.put(`${base}/folders/order`, faculty, asyncRoute(async (req, res) => {
    const existing = await foldersFor(req.params.courseId);
    const ids = req.body.ids;
    if (!Array.isArray(ids) || ids.length !== existing.length || new Set(ids).size !== existing.length ||
        ids.some((id) => typeof id !== 'string' || !existing.some((folder) => folder._id === id)))
      return fail(res, 400, 'Provide every folder in this course once');
    if (!ids.length) return res.json([]);
    await Folder.bulkWrite(ids.map((id, position) => ({ updateOne: {
      filter: { _id: id, course: req.params.courseId }, update: { $set: { position } },
    } })));
    return res.json(await foldersFor(req.params.courseId));
  }));
  app.put(`${base}/folders/:folderId`, faculty, asyncRoute(async (req, res) => {
    const folderName = text(req.body.name);
    if (!folderName || folderName.length > 60) return fail(res, 400, 'Folder name must be 1–60 characters');
    if ((await foldersFor(req.params.courseId)).some((x) => x._id !== req.params.folderId && x.name.toLowerCase() === folderName.toLowerCase()))
      return fail(res, 409, 'Folder already exists');
    const row = await Folder.findOneAndUpdate({ _id: req.params.folderId, course: req.params.courseId },
      { name: folderName }, { new: true, runValidators: true });
    return row ? res.json(row) : fail(res, 404, 'Folder not found');
  }));
  app.delete(`${base}/folders/:folderId`, faculty, asyncRoute(async (req, res) => {
    const row = await Folder.findOneAndDelete({ _id: req.params.folderId, course: req.params.courseId });
    if (!row) return fail(res, 404, 'Folder not found');
    await Post.updateMany({ course: req.params.courseId }, { $pull: { folders: row._id } });
    return res.sendStatus(204);
  }));

  app.get(`${base}/posts`, asyncRoute(async (req, res) => {
    const posts = await Post.find({ course: req.params.courseId }).sort({ createdAt: -1 }).lean();
    const shown = posts.filter((post) => visible(post, req.session.currentUser));
    const answers = await Answer.find({ post: { $in: shown.map((post) => post._id) } }).select('post').lean();
    const answered = new Set(answers.map((answer) => answer.post));
    res.json(shown.map((post) => ({ ...post, resolved: post.resolved ?? false, answered: answered.has(post._id) })));
  }));
  app.post(`${base}/posts`, asyncRoute(async (req, res) => {
    const user = req.session.currentUser;
    const summary = text(req.body.summary), details = html(req.body.details);
    const folders = Array.isArray(req.body.folders) ? [...new Set(req.body.folders.filter((v) => typeof v === 'string'))] : [];
    if (!['QUESTION', 'NOTE'].includes(req.body.type) || !summary || summary.length > 100 || !hasContent(details) || !folders.length)
      return fail(res, 400, 'Type, summary (at most 100 characters), details and a folder are required');
    if (!['ALL', 'SELECTED'].includes(req.body.audience)) return fail(res, 400, 'Choose who can see this post');
    const valid = await Folder.countDocuments({ _id: { $in: folders }, course: req.params.courseId });
    if (valid !== folders.length) return fail(res, 400, 'Choose folders from this course');
    const recipients = req.body.visibleTo;
    if (recipients !== undefined && (!Array.isArray(recipients) || recipients.some((v) => typeof v !== 'string')))
      return fail(res, 400, 'Invalid recipients');
    let visibleTo = [];
    if (req.body.audience === 'SELECTED') {
      visibleTo = [...new Set(recipients || [])];
      if (!visibleTo.length) return fail(res, 400, 'Choose at least one recipient');
      const members = await enrollmentDao.findEnrollmentsForCourse(req.params.courseId);
      if (visibleTo.some((id) => id !== 'INSTRUCTORS' && !members.some((m) => m.user === id)))
        return fail(res, 400, 'Recipients must belong to this course');
    }
    const post = await Post.create({ course: req.params.courseId, type: req.body.type, summary,
      details, folders, visibleTo, author: user._id, authorName: name(user), authorRole: user.role,
      viewedBy: [user._id] });
    res.status(201).json(post);
  }));
  app.get(`${base}/posts/:postId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    await Post.updateOne({ _id: post._id }, { $addToSet: { viewedBy: req.session.currentUser._id } });
    res.json({ ...post, viewedBy: [...new Set([...post.viewedBy, req.session.currentUser._id])],
      answers: await Answer.find({ post: post._id }).sort({ createdAt: 1 }).lean(),
      discussions: await Discussion.find({ post: post._id }).sort({ createdAt: 1 }).lean() });
  }));
  app.put(`${base}/posts/:postId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    if (!canEdit(post, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    const summary = text(req.body.summary), details = html(req.body.details);
    if (!summary || summary.length > 100 || !hasContent(details)) return fail(res, 400, 'Summary and details are required');
    res.json(await Post.findByIdAndUpdate(post._id, { summary, details }, { new: true }));
  }));
  app.put(`${base}/posts/:postId/resolution`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    if (!canEdit(post, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    if (post.type !== 'QUESTION' || typeof req.body.resolved !== 'boolean')
      return fail(res, 400, 'Choose resolved or unresolved for a question');
    res.json(await Post.findByIdAndUpdate(post._id, { resolved: req.body.resolved }, { new: true }));
  }));
  app.delete(`${base}/posts/:postId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    if (!canEdit(post, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    await Promise.all([Post.deleteOne({ _id: post._id }), Answer.deleteMany({ post: post._id }), Discussion.deleteMany({ post: post._id })]);
    res.sendStatus(204);
  }));

  app.post(`${base}/posts/:postId/answers`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    if (post.type !== 'QUESTION' || await Answer.exists({ post: post._id, authorRole: instructor(req.session.currentUser) ? 'FACULTY' : 'STUDENT' }))
      return fail(res, 400, 'This question already has an answer from this group');
    const value = html(req.body.text);
    if (!hasContent(value)) return fail(res, 400, 'Answer is required');
    const user = req.session.currentUser;
    res.status(201).json(await Answer.create({ post: post._id, author: user._id, authorName: name(user),
      authorRole: instructor(user) ? 'FACULTY' : 'STUDENT', text: value }));
  }));
  app.put(`${base}/posts/:postId/answers/:answerId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    const answer = await Answer.findOne({ _id: req.params.answerId, post: post._id }).lean();
    if (!answer) return fail(res, 404, 'Answer not found');
    if (!canEdit(answer, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    const value = html(req.body.text); if (!hasContent(value)) return fail(res, 400, 'Answer is required');
    res.json(await Answer.findByIdAndUpdate(answer._id, { text: value }, { new: true }));
  }));
  app.delete(`${base}/posts/:postId/answers/:answerId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    const answer = await Answer.findOne({ _id: req.params.answerId, post: post._id }).lean();
    if (!answer) return fail(res, 404, 'Answer not found');
    if (!canEdit(answer, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    await Answer.deleteOne({ _id: answer._id }); res.sendStatus(204);
  }));

  app.post(`${base}/posts/:postId/discussions`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    const value = text(req.body.text); if (!value) return fail(res, 400, 'Discussion text is required');
    const parent = req.body.parent || null;
    if (parent && !await Discussion.exists({ _id: parent, post: post._id })) return fail(res, 400, 'Reply target not found');
    const user = req.session.currentUser;
    res.status(201).json(await Discussion.create({ post: post._id, parent, author: user._id, authorName: name(user), text: value }));
  }));
  app.put(`${base}/posts/:postId/discussions/:discussionId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    const row = await Discussion.findOne({ _id: req.params.discussionId, post: post._id }).lean();
    if (!row) return fail(res, 404, 'Discussion not found');
    if (!canEdit(row, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    const changes = {};
    if ('text' in req.body) { changes.text = text(req.body.text); if (!changes.text) return fail(res, 400, 'Text is required'); }
    if ('resolved' in req.body) { if (row.parent || typeof req.body.resolved !== 'boolean') return fail(res, 400, 'Only a discussion can be resolved'); changes.resolved = req.body.resolved; }
    res.json(await Discussion.findByIdAndUpdate(row._id, changes, { new: true }));
  }));
  app.delete(`${base}/posts/:postId/discussions/:discussionId`, asyncRoute(async (req, res) => {
    const post = await loadPost(req, res); if (!post) return;
    const row = await Discussion.findOne({ _id: req.params.discussionId, post: post._id }).lean();
    if (!row) return fail(res, 404, 'Discussion not found');
    if (!canEdit(row, req.session.currentUser)) return fail(res, 403, 'Not authorized');
    const ids = [row._id];
    for (let i = 0; i < ids.length; i++) {
      const children = await Discussion.find({ parent: ids[i], post: post._id }).select('_id').lean();
      ids.push(...children.map((child) => child._id));
    }
    await Discussion.deleteMany({ _id: { $in: ids }, post: post._id }); res.sendStatus(204);
  }));
  app.get(`${base}/stats`, asyncRoute(async (req, res) => {
    const posts = (await Post.find({ course: req.params.courseId }).lean()).filter((post) => visible(post, req.session.currentUser));
    const answers = await Answer.find({ post: { $in: posts.map((post) => post._id) } }).lean();
    const members = await enrollmentDao.findUsersForCourse(req.params.courseId);
    res.json({ unread: posts.filter((post) => !post.viewedBy.includes(req.session.currentUser._id)).length,
      unanswered: posts.filter((post) => post.type === 'QUESTION' && !answers.some((a) => a.post === post._id)).length,
      posts: posts.length, instructorResponses: answers.filter((a) => a.authorRole === 'FACULTY').length,
      studentResponses: answers.filter((a) => a.authorRole === 'STUDENT').length,
      students: members.filter((u) => u.role === 'STUDENT').length });
  }));
}
