const readline = require('readline');

function createShell({ prompt = 'you> ', onLine, onExit }) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt });

  function start() {
    rl.prompt();
    rl.on('line', async (line) => {
      try {
        if (onLine) await onLine(line);
      } catch (e) {
        console.error('shell error:', e?.message || e);
      } finally {
        rl.prompt();
      }
    });

    rl.on('SIGINT', () => {
      if (onExit) onExit();
      console.log('\nBye');
      process.exit(0);
    });
  }

  return { start };
}

module.exports = { createShell };
