const path = require('path');

module.exports = {
  apps: [
    {
      name: 'tumanza',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env_file: path.join(__dirname, '.env'),
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
