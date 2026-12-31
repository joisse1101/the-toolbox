window.MockKit = {
  MockTag: function MockTag(props) {
    return React.createElement('span', { className: 'mock-tag' }, props.children);
  },
};
