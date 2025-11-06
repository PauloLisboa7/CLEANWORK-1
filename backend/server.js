const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
require('dotenv').config();

const port = process.env.PORT || 5000;
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

io.on('connection', (socket) => {
  console.log('Cliente Socket.IO conectado:', socket.id);
  socket.on('disconnect', () => {
    console.log('Cliente Socket.IO desconectado:', socket.id);
  });
});

// Disponibilizar io para as rotas (app.locals.io)
app.locals.io = io;

server.listen(port, () => {
  console.log(`Servidor (com Socket.IO) rodando na porta ${port}`);
});
