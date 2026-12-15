const fs = require('node:fs');
const path = require('node:path');
const express = require('express');

const indexRouter = require('./routes/index');
const { AUTHOR, SITE, TOOL } = require('./config/site');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// A small profile photo. The top bar shows it only when the file exists.
const AVATAR_FILE = path.join(__dirname, '..', 'public', 'img', 'avatar.jpg');

// Contact details for the footer of every page.
app.use((req, res, next) => {
  res.locals.author = AUTHOR;
  res.locals.site = SITE;
  res.locals.tool = TOOL;
  res.locals.avatar = fs.existsSync(AVATAR_FILE) ? '/img/avatar.jpg' : null;
  next();
});

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/', indexRouter);

// Unknown route.
app.use((req, res) => {
  res.status(404).render('error', {
    noindex: true,
    title: 'Page not found',
    message: 'This page does not exist. Go back to the home page and try again.',
  });
});

// Unexpected error.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', {
    noindex: true,
    title: 'Something went wrong',
    message: 'The server could not complete this request. Try again in a moment.',
  });
});

module.exports = app;
