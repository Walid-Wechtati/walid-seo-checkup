const path = require('node:path');
const express = require('express');

const indexRouter = require('./routes/index');
const { AUTHOR, TOOL } = require('./config/site');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Contact details for the footer of every page.
app.use((req, res, next) => {
  res.locals.author = AUTHOR;
  res.locals.tool = TOOL;
  next();
});

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/', indexRouter);

// Unknown route.
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page not found',
    message: 'This page does not exist. Go back to the home page and try again.',
  });
});

// Unexpected error.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', {
    title: 'Something went wrong',
    message: 'The server could not complete this request. Try again in a moment.',
  });
});

module.exports = app;
