const log = require('electron-log');

// Format the log output
log.transports.file.level = 'info';
log.transports.console.format = '[{h}:{i}:{s}.{ms}] [{level}] {text}';

// Override default console.log and console.error
Object.assign(console, log.functions);

module.exports = log;
