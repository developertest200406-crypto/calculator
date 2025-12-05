// Calculator Logic (script.js)

document.addEventListener('DOMContentLoaded', () => {
  const lockOverlay = document.getElementById('lockOverlay');
  const calcContent = document.getElementById('calcContent');
  const display = document.getElementById('display');
  const buttons = document.getElementById('buttons');
  let currentExpression = '';
  let isLocked = true;

  // --- 1. Expression Parser (Replaces eval) ---
  
  /**
   * Basic implementation of the Shunting-Yard algorithm and RPN evaluation
   * to safely calculate expressions respecting operator precedence and parentheses.
   * * Supports +, -, *, /, and parentheses.
   */
  const Calculator = {
    precedence: { '+': 1, '-': 1, '*': 2, '/': 2 },
    isOperator: (token) => ['+', '-', '*', '/'].includes(token),

    // Converts infix expression to an array of RPN tokens
    toRPN: (tokens) => {
      const output = [];
      const operators = [];
      
      for (const token of tokens) {
        if (!isNaN(parseFloat(token))) {
          output.push(token); // Numbers go directly to output
        } else if (Calculator.isOperator(token)) {
          while (
            operators.length > 0 &&
            Calculator.isOperator(operators[operators.length - 1]) &&
            Calculator.precedence[operators[operators.length - 1]] >= Calculator.precedence[token]
          ) {
            output.push(operators.pop()); // Pop higher or equal precedence operators
          }
          operators.push(token);
        } else if (token === '(') {
          operators.push(token);
        } else if (token === ')') {
          while (operators.length > 0 && operators[operators.length - 1] !== '(') {
            output.push(operators.pop());
          }
          if (operators.length === 0 || operators.pop() !== '(') {
            throw new Error("Mismatched parentheses");
          }
        }
      }
      
      while (operators.length > 0) {
        if (operators[operators.length - 1] === '(') {
           throw new Error("Mismatched parentheses");
        }
        output.push(operators.pop());
      }
      return output;
    },

    // Evaluates RPN expression
    evaluateRPN: (rpn) => {
      const stack = [];

      for (const token of rpn) {
        if (!isNaN(parseFloat(token))) {
          stack.push(parseFloat(token));
        } else if (Calculator.isOperator(token)) {
          if (stack.length < 2) throw new Error("Invalid expression structure");
          const b = stack.pop();
          const a = stack.pop();
          let result;
          
          switch (token) {
            case '+': result = a + b; break;
            case '-': result = a - b; break;
            case '*': result = a * b; break;
            case '/': 
              if (b === 0) throw new Error("Division by zero");
              result = a / b; 
              break;
          }
          stack.push(result);
        }
      }

      if (stack.length !== 1) throw new Error("Invalid expression");
      return stack[0];
    },

    // Tokenizer function (simplistic)
    tokenize: (expression) => {
      // Add spaces around operators and parentheses for easy splitting
      expression = expression.replace(/([+\-*/()])|(\b\.\b)/g, ' $1 ');
      // Handle negative numbers at the start or after an opening parenthesis
      expression = expression.replace(/(\(|\s)-(\d+(\.\d+)?)/g, '$1~tempNeg~$2');
      
      let tokens = expression.split(/\s+/).filter(t => t);
      
      // Convert the ~tempNeg~ marker back
      tokens = tokens.map(t => t.startsWith('~tempNeg~') ? '-' + t.substring(9) : t);
      
      // Combine numbers and decimals that were split
      const refinedTokens = [];
      for (let i = 0; i < tokens.length; i++) {
          if (tokens[i] === '.' && i > 0 && !isNaN(parseFloat(refinedTokens[refinedTokens.length - 1]))) {
              // Assumes the next token after '.' is the rest of the number
              refinedTokens[refinedTokens.length - 1] += '.' + tokens[++i];
          } else {
              refinedTokens.push(tokens[i]);
          }
      }
      // Clean up any remaining lone decimals
      return refinedTokens.filter(t => t !== '.'); 
    },

    calculate: (expression) => {
      try {
        const tokens = Calculator.tokenize(expression);
        const rpn = Calculator.toRPN(tokens);
        const result = Calculator.evaluateRPN(rpn);
        // Limit to a reasonable number of decimal places for display
        return parseFloat(result.toFixed(10)).toString(); 
      } catch (e) {
        console.error("Calculation Error:", e.message);
        return 'Error';
      }
    }
  };
  
  // --- 2. Calculator Interaction Logic ---
  
  const updateDisplay = (value) => {
    display.value = value;
  };

  const handleButtonClick = (value) => {
    if (value === '=') {
      currentExpression = Calculator.calculate(currentExpression);
      updateDisplay(currentExpression);
      return;
    }

    if (value === 'C') {
      currentExpression = '';
      updateDisplay('0');
      return;
    }

    if (value === '±') {
      // Logic for changing the sign of the last number in the expression
      const tokens = Calculator.tokenize(currentExpression);
      
      // Find the index of the last numeric token
      let lastNumIndex = -1;
      for (let i = tokens.length - 1; i >= 0; i--) {
        if (!isNaN(parseFloat(tokens[i]))) {
          lastNumIndex = i;
          break;
        } else if (Calculator.isOperator(tokens[i]) || tokens[i] === '(' || tokens[i] === ')') {
          // Stop searching if we hit an operator or parenthesis
          break;
        }
      }

      if (lastNumIndex !== -1) {
        const num = tokens[lastNumIndex];
        const replacement = num.startsWith('-') ? num.substring(1) : '-' + num;
        
        // Reconstruct the expression (simplistic, assuming no complex preceding elements)
        // A more robust solution for display should use the RPN logic, but for simple sign change, this works.
        const originalNumberString = tokens[lastNumIndex].includes('-') ? `(-${tokens[lastNumIndex].substring(1)})` : tokens[lastNumIndex];
        
        // This is complex to do accurately without an AST, so we rely on the Calculator's internal tokenization helper:
        const tokenString = tokens.slice(0, lastNumIndex).join('') + tokens[lastNumIndex] + tokens.slice(lastNumIndex + 1).join('');
        currentExpression = tokenString.replace(new RegExp(tokens[lastNumIndex].replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&') + '(?![\\d.]*\\))'), replacement);

      } else if (currentExpression === '' || currentExpression === '0') {
         // Start a new negative expression if the screen is empty
         currentExpression = '-';
      }
      
      updateDisplay(currentExpression || '0');
      return;
    }
    
    // Append value
    currentExpression += value;
    updateDisplay(currentExpression);
  };

  buttons.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn')) {
      handleButtonClick(e.target.dataset.val);
    }
  });
  
  // --- 3. App Launch and Swipe Gesture Animations ---

  /**
   * Simulates the app launching from the home screen icon.
   * Triggers after the lock screen is dismissed.
   */
  const animateLaunch = () => {
    calcContent.classList.add('active');
    // Set initial display
    updateDisplay('0');
  };

  let startY = 0;
  let currentY = 0;

  const finishSwipe = (y) => {
    const screenHeight = lockOverlay.offsetHeight;
    const threshold = screenHeight * 0.3; // 30% swipe up to unlock

    if (startY - y > threshold) {
      // Successful swipe UP (Unlock)
      lockOverlay.style.transition = 'transform 0.4s ease-out, opacity 0.3s';
      lockOverlay.style.transform = `translateY(-${screenHeight}px)`;
      lockOverlay.style.opacity = '0';
      isLocked = false;
      
      setTimeout(() => {
        lockOverlay.classList.add('hidden');
        animateLaunch();
      }, 400);

    } else {
      // Failed swipe or tap (Snap back to original position)
      lockOverlay.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'; // Spring back effect
      lockOverlay.style.transform = `translateY(0px)`;
      lockOverlay.style.opacity = '1';
    }
    // Reset state
    lockOverlay.removeEventListener('touchmove', handleTouchMove);
    lockOverlay.removeEventListener('touchend', handleTouchEnd);
    lockOverlay.removeEventListener('mouseup', handleTouchEnd);
    lockOverlay.removeEventListener('mouseleave', handleTouchEnd);
  };

  const handleTouchStart = (e) => {
    if (!isLocked) return;
    // Get starting Y position from touch or mouse event
    startY = e.touches ? e.touches[0].clientY : e.clientY;
    lockOverlay.style.transition = 'none'; // Disable transition for dragging
    
    lockOverlay.addEventListener('touchmove', handleTouchMove);
    lockOverlay.addEventListener('touchend', handleTouchEnd);

    // For desktop mouse dragging
    if (!e.touches) {
       lockOverlay.addEventListener('mousemove', handleTouchMove);
       lockOverlay.addEventListener('mouseup', handleTouchEnd);
       lockOverlay.addEventListener('mouseleave', handleTouchEnd);
    }
  };

  const handleTouchMove = (e) => {
    if (!isLocked) return;
    // Get current Y position from touch or mouse event
    currentY = e.touches ? e.touches[0].clientY : e.clientY;
    const deltaY = currentY - startY;

    // Only allow upward swipe (negative deltaY)
    if (deltaY < 0) {
      lockOverlay.style.transform = `translateY(${deltaY}px)`;
    }
  };

  const handleTouchEnd = (e) => {
    if (!isLocked) return;
    finishSwipe(currentY);
  };
  
  // Tap on lock screen to dismiss as fallback
  lockOverlay.addEventListener('click', () => {
     if (isLocked) finishSwipe(-lockOverlay.offsetHeight); // Simulate full swipe up on tap
  });

  // Attach main touch/mouse listeners
  lockOverlay.addEventListener('touchstart', handleTouchStart);
  lockOverlay.addEventListener('mousedown', handleTouchStart); // For desktop testing

  // Initial check (in case touch events aren't fully supported immediately)
  updateDisplay('0');
});