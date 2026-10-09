import { useState } from 'react';

function Auth() {
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  return (
    <form action="">
      <input
        type="text"
        onChange={(e) => setPassword(e.target.value)}
        value={password}
      />
      <input
        type="text"
        onChange={(e) => setName(e.target.value)}
        value={name}
      />
    </form>
  );
}

function App() {
  return <Auth/>
}

export default App;
